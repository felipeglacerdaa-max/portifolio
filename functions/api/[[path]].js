const json = (body, status = 200) =>
    Response.json(body, { status, headers: { 'cache-control': 'no-store' } });

const failure = (message, status = 400) => json({ error: message }, status);

const readJson = async (request) => {
    try {
        return { value: await request.json() };
    } catch {
        return { response: failure('Invalid JSON body.') };
    }
};

const readRows = async (result) => result.results ?? [];

const mapProject = (row) => ({
    ...row,
    tags: JSON.parse(row.tags),
});

const validUrl = (value) => {
    if (!value) return true;
    try {
        return ['http:', 'https:'].includes(new URL(value).protocol);
    } catch {
        return false;
    }
};

const validateSettings = (data) => {
    const fields = ['email', 'phone_number', 'github_url', 'linkedin_url', 'resume_link'];
    const settings = Object.fromEntries(fields.map((field) => [field, String(data[field] ?? '').trim()]));
    if (!validUrl(settings.github_url) || !validUrl(settings.linkedin_url) || !validUrl(settings.resume_link)) {
        return { error: 'Links must use HTTP or HTTPS.' };
    }
    return { value: settings };
};

const validateProject = (data) => {
    if (typeof data.title !== 'string' || !data.title.trim()) {
        return { error: 'Project title is required.' };
    }
    if (data.link && !validUrl(data.link)) {
        return { error: 'Project link must use HTTP or HTTPS.' };
    }
    if (data.image_url && !validUrl(data.image_url) && !data.image_url.startsWith('/api/files/')) {
        return { error: 'Project image URL is invalid.' };
    }
    if (data.tags !== undefined && !Array.isArray(data.tags)) {
        return { error: 'Project tags must be a list.' };
    }
    return {
        value: {
            title: data.title.trim(),
            subtitle: String(data.subtitle ?? '').trim(),
            description: String(data.description ?? '').trim(),
            tags: (data.tags ?? []).map((tag) => String(tag).trim()).filter(Boolean),
            link: String(data.link ?? '').trim(),
            image_url: data.image_url ? String(data.image_url).trim() : null,
        },
    };
};

const validateSkill = (data) => {
    if (typeof data.name !== 'string' || !data.name.trim()) {
        return { error: 'Skill name is required.' };
    }
    if (!['Frontend', 'Backend'].includes(data.category)) {
        return { error: 'Skill category is invalid.' };
    }
    return {
        value: {
            name: data.name.trim(),
            category: data.category,
            icon: String(data.icon ?? '').trim(),
        },
    };
};

async function handlePublicGet(env) {
    const [settings, projects, skills] = await Promise.all([
        env.DB.prepare('SELECT email, phone_number, github_url, linkedin_url, resume_link FROM portfolio_settings WHERE id = 1').first(),
        env.DB.prepare('SELECT id, title, subtitle, description, tags, link, image_url, display_order FROM projects ORDER BY display_order, title').all(),
        env.DB.prepare('SELECT id, name, category, icon, display_order FROM skills ORDER BY display_order, name').all(),
    ]);

    return json({
        settings: settings ?? {},
        projects: (await readRows(projects)).map(mapProject),
        skills: await readRows(skills),
    });
}

async function handleSettings(request, env) {
    if (request.method === 'GET') {
        return json(await env.DB.prepare('SELECT email, phone_number, github_url, linkedin_url, resume_link FROM portfolio_settings WHERE id = 1').first() ?? {});
    }
    if (request.method !== 'PUT') return failure('Method not allowed.', 405);

    const body = await readJson(request);
    if (body.response) return body.response;
    const validated = validateSettings(body.value);
    if (validated.error) return failure(validated.error);

    const { email, phone_number, github_url, linkedin_url, resume_link } = validated.value;
    await env.DB.prepare(`
        INSERT INTO portfolio_settings (id, email, phone_number, github_url, linkedin_url, resume_link)
        VALUES (1, ?, ?, ?, ?, ?)
        ON CONFLICT(id) DO UPDATE SET
            email = excluded.email,
            phone_number = excluded.phone_number,
            github_url = excluded.github_url,
            linkedin_url = excluded.linkedin_url,
            resume_link = excluded.resume_link
    `).bind(email, phone_number, github_url, linkedin_url, resume_link).run();
    return json({ success: true });
}

async function handleProjects(request, env, id) {
    if (request.method === 'GET') {
        if (id) {
            const project = await env.DB.prepare('SELECT * FROM projects WHERE id = ?').bind(id).first();
            return project ? json(mapProject(project)) : failure('Project not found.', 404);
        }
        const result = await env.DB.prepare('SELECT * FROM projects ORDER BY display_order, title').all();
        return json((await readRows(result)).map(mapProject));
    }

    if (request.method === 'POST' && !id) {
        const body = await readJson(request);
        if (body.response) return body.response;
        const validated = validateProject(body.value);
        if (validated.error) return failure(validated.error);
        const project = validated.value;
        const id = crypto.randomUUID();
        const order = await env.DB.prepare('SELECT COALESCE(MAX(display_order), -1) + 1 AS next_order FROM projects').first();
        await env.DB.prepare(`
            INSERT INTO projects (id, title, subtitle, description, tags, link, image_url, display_order)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?)
        `).bind(id, project.title, project.subtitle, project.description, JSON.stringify(project.tags), project.link, project.image_url, order.next_order).run();
        return json({ id, ...project, display_order: order.next_order }, 201);
    }

    if (request.method === 'PUT' && id) {
        const body = await readJson(request);
        if (body.response) return body.response;
        const validated = validateProject(body.value);
        if (validated.error) return failure(validated.error);
        const project = validated.value;
        const result = await env.DB.prepare(`
            UPDATE projects SET title = ?, subtitle = ?, description = ?, tags = ?, link = ?, image_url = ?
            WHERE id = ?
        `).bind(project.title, project.subtitle, project.description, JSON.stringify(project.tags), project.link, project.image_url, id).run();
        return result.meta.changes ? json({ id, ...project }) : failure('Project not found.', 404);
    }

    if (request.method === 'DELETE' && id) {
        const result = await env.DB.prepare('DELETE FROM projects WHERE id = ?').bind(id).run();
        return result.meta.changes ? json({ success: true }) : failure('Project not found.', 404);
    }

    return failure('Method not allowed.', 405);
}

async function handleSkills(request, env, id) {
    if (request.method === 'GET') {
        if (id) {
            const skill = await env.DB.prepare('SELECT * FROM skills WHERE id = ?').bind(id).first();
            return skill ? json(skill) : failure('Skill not found.', 404);
        }
        const result = await env.DB.prepare('SELECT * FROM skills ORDER BY display_order, name').all();
        return json(await readRows(result));
    }

    if (request.method === 'POST' && !id) {
        const body = await readJson(request);
        if (body.response) return body.response;
        const validated = validateSkill(body.value);
        if (validated.error) return failure(validated.error);
        const skill = validated.value;
        const id = crypto.randomUUID();
        const order = await env.DB.prepare('SELECT COALESCE(MAX(display_order), -1) + 1 AS next_order FROM skills').first();
        await env.DB.prepare('INSERT INTO skills (id, name, category, icon, display_order) VALUES (?, ?, ?, ?, ?)')
            .bind(id, skill.name, skill.category, skill.icon, order.next_order).run();
        return json({ id, ...skill, display_order: order.next_order }, 201);
    }

    if (request.method === 'PUT' && id) {
        const body = await readJson(request);
        if (body.response) return body.response;
        const validated = validateSkill(body.value);
        if (validated.error) return failure(validated.error);
        const skill = validated.value;
        const result = await env.DB.prepare('UPDATE skills SET name = ?, category = ?, icon = ? WHERE id = ?')
            .bind(skill.name, skill.category, skill.icon, id).run();
        return result.meta.changes ? json({ id, ...skill }) : failure('Skill not found.', 404);
    }

    if (request.method === 'DELETE' && id) {
        const result = await env.DB.prepare('DELETE FROM skills WHERE id = ?').bind(id).run();
        return result.meta.changes ? json({ success: true }) : failure('Skill not found.', 404);
    }

    return failure('Method not allowed.', 405);
}

async function handleUpload(request, env) {
    if (request.method !== 'POST') return failure('Method not allowed.', 405);
    const formData = await request.formData();
    const file = formData.get('file');
    const kind = formData.get('kind');
    if (!file || typeof file === 'string') return failure('A file is required.');

    const isResume = kind === 'resume';
    const allowedTypes = isResume
        ? new Map([['application/pdf', 'pdf']])
        : new Map([['image/jpeg', 'jpg'], ['image/png', 'png'], ['image/webp', 'webp']]);
    const extension = allowedTypes.get(file.type);
    const maxBytes = isResume ? 20 * 1024 * 1024 : 10 * 1024 * 1024;
    if (!extension) return failure(isResume ? 'Only PDF files are allowed for a resume.' : 'Only JPEG, PNG, and WebP images are allowed.');
    if (file.size === 0 || file.size > maxBytes) return failure(`File size must be between 1 byte and ${maxBytes / 1024 / 1024} MB.`);

    const key = `${isResume ? 'resumes' : 'projects'}/${crypto.randomUUID()}.${extension}`;
    await env.PORTFOLIO_FILES.put(key, file.stream(), {
        httpMetadata: { contentType: file.type },
    });
    return json({ url: `/api/files/${key}` }, 201);
}

export async function onRequest(context) {
    const { request, env } = context;
    const path = new URL(request.url).pathname.split('/').filter(Boolean);

    try {
        if (path.length === 2 && path[1] === 'public' && request.method === 'GET') {
            return await handlePublicGet(env);
        }
        if (path[1] !== 'admin') return failure('Not found.', 404);

        if (path[2] === 'settings' && path.length === 3) {
            return await handleSettings(request, env);
        }
        if (path[2] === 'projects' && path.length <= 4) {
            return await handleProjects(request, env, path[3]);
        }
        if (path[2] === 'skills' && path.length <= 4) {
            return await handleSkills(request, env, path[3]);
        }
        if (path[2] === 'uploads' && path.length === 3) {
            return await handleUpload(request, env);
        }
        return failure('Not found.', 404);
    } catch (error) {
        console.error('Cloudflare API request failed:', error);
        return failure('Internal server error.', 500);
    }
}
