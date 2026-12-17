import { supabase } from './supabase-client.js';

document.addEventListener('DOMContentLoaded', async () => {
    try {
        const { data: { session }, error } = await supabase.auth.getSession();
        if (error) throw error;
        if (session) {
            document.body.style.display = 'block';
        } else {
            window.location.replace('login.html');
            return;
        }
    } catch (error) {
        console.error('Unable to check admin session:', error);
        window.location.replace('login.html');
        return;
    }

    const toast = document.getElementById('toast');
    const escapeHtml = (value) => String(value ?? '').replace(/[&<>"']/g, (character) => ({
        '&': '&amp;',
        '<': '&lt;',
        '>': '&gt;',
        '"': '&quot;',
        "'": '&#39;',
    }[character]));

    const showToast = (message, isError = false) => {
        toast.querySelector('span').textContent = message;
        toast.className = `toast show ${isError ? 'error' : 'success'}`;
        toast.querySelector('i').className = isError ? 'ph ph-x-circle' : 'ph ph-check-circle';
        setTimeout(() => toast.classList.remove('show'), 3000);
    };

    const setLoading = (button, isLoading, originalText) => {
        button.disabled = isLoading;
        button.innerHTML = isLoading
            ? 'Processando... <i class="ph ph-spinner ph-spin"></i>'
            : originalText;
    };

    const uploadFile = async (file, kind) => {
        const extension = file.name.split('.').pop().toLowerCase();
        const fileName = `${crypto.randomUUID()}.${extension}`;
        const filePath = kind === 'resume' ? `resumes/${fileName}` : fileName;
        const { error } = await supabase.storage.from('project-images').upload(filePath, file);
        if (error) throw error;
        const { data } = supabase.storage.from('project-images').getPublicUrl(filePath);
        return data.publicUrl;
    };

    const navButtons = document.querySelectorAll('.section-nav__btn');
    const sections = document.querySelectorAll('.admin__section');
    const navMenu = document.getElementById('nav-menu');
    const navToggle = document.getElementById('nav-toggle');

    navToggle?.addEventListener('click', () => navMenu.classList.toggle('show-menu'));
    document.addEventListener('click', (event) => {
        if (navMenu?.classList.contains('show-menu')
            && !navMenu.contains(event.target)
            && !navToggle?.contains(event.target)) {
            navMenu.classList.remove('show-menu');
        }
    });

    navButtons.forEach((button) => button.addEventListener('click', () => {
        navButtons.forEach((item) => item.classList.remove('active'));
        sections.forEach((section) => section.classList.remove('active'));
        button.classList.add('active');
        document.getElementById(`${button.dataset.target}-section`).classList.add('active');
        navMenu?.classList.remove('show-menu');
    }));

    document.getElementById('logout-btn').addEventListener('click', async () => {
        try {
            const { error } = await supabase.auth.signOut();
            if (error) {
                throw error;
            }
            window.location.assign('login.html');
        } catch (error) {
            console.error('Unable to sign out:', error);
            showToast('Erro ao sair da conta', true);
        }
    });

    const settingsForm = document.getElementById('settings-form');
    const saveSettingsButton = document.getElementById('save-settings-btn');
    const settingsFields = {
        email: document.getElementById('email'),
        phone_number: document.getElementById('phone'),
        github_url: document.getElementById('github'),
        linkedin_url: document.getElementById('linkedin'),
        resume_link: document.getElementById('resume'),
    };
    let settingsId = null;
    const loadSettings = async () => {
        try {
            const { data, error } = await supabase
                .from('portfolio_settings')
                .select('*')
                .limit(1)
                .maybeSingle();
            if (error) throw error;
            settingsId = data?.id ?? null;
            Object.entries(settingsFields).forEach(([key, field]) => { field.value = data?.[key] || ''; });
        } catch (error) {
            console.error('Unable to load settings:', error);
            showToast('Erro ao carregar configurações', true);
        }
    };

    settingsForm.addEventListener('submit', async (event) => {
        event.preventDefault();
        setLoading(saveSettingsButton, true, 'Salvar Alterações <i class="ph ph-floppy-disk"></i>');
        try {
            const settings = Object.fromEntries(Object.entries(settingsFields).map(([key, field]) => [key, field.value]));
            const result = settingsId
                ? await supabase.from('portfolio_settings').update(settings).eq('id', settingsId)
                : await supabase.from('portfolio_settings').insert(settings);
            if (result.error) throw result.error;
            await loadSettings();
            showToast('Configurações salvas!');
        } catch (error) {
            console.error('Unable to save settings:', error);
            showToast(error.message || 'Erro ao salvar configurações', true);
        } finally {
            setLoading(saveSettingsButton, false, 'Salvar Alterações <i class="ph ph-floppy-disk"></i>');
        }
    });

    const projectForm = document.getElementById('project-form');
    const projectId = document.getElementById('project-id');
    const projectImage = document.getElementById('project-image');
    const projectImageFile = document.getElementById('project-image-file');
    const projectImagePreview = document.getElementById('project-image-preview');
    const projectImagePreviewImg = projectImagePreview.querySelector('img');
    const saveProjectButton = document.getElementById('save-project-btn');
    const cancelProjectButton = document.getElementById('cancel-project-btn');
    const projectsList = document.getElementById('projects-list');
    let projects = [];

    const loadProjects = async () => {
        try {
            const { data, error } = await supabase
                .from('projects')
                .select('*')
                .order('display_order', { ascending: true });
            if (error) throw error;
            projects = data;
            projectsList.innerHTML = projects.map((project) => `
                <div class="item-card">
                    <div class="item-info">
                        <h4>${escapeHtml(project.title)}</h4>
                        <p>${escapeHtml(project.subtitle)}</p>
                    </div>
                    <div class="item-actions">
                        <button class="btn-icon" data-edit-project="${escapeHtml(project.id)}" aria-label="Editar projeto"><i class="ph ph-pencil"></i></button>
                        <button class="btn-icon btn-icon--delete" data-delete-project="${escapeHtml(project.id)}" aria-label="Excluir projeto"><i class="ph ph-trash"></i></button>
                    </div>
                </div>
            `).join('');
        } catch (error) {
            console.error('Unable to load projects:', error);
            showToast('Erro ao carregar projetos', true);
        }
    };

    projectsList.addEventListener('click', async (event) => {
        const editButton = event.target.closest('[data-edit-project]');
        const deleteButton = event.target.closest('[data-delete-project]');
        if (editButton) {
            const project = projects.find((item) => item.id === editButton.dataset.editProject);
            if (!project) return;
            projectId.value = project.id;
            document.getElementById('project-title').value = project.title;
            document.getElementById('project-subtitle').value = project.subtitle || '';
            document.getElementById('project-desc').value = project.description || '';
            document.getElementById('project-tags').value = (project.tags || []).join(', ');
            document.getElementById('project-link').value = project.link || '';
            projectImage.value = project.image_url || '';
            projectImageFile.value = '';
            projectImagePreview.style.display = project.image_url ? 'block' : 'none';
            projectImagePreviewImg.src = project.image_url || '';
            saveProjectButton.innerHTML = 'Atualizar Projeto <i class="ph ph-check"></i>';
            cancelProjectButton.style.display = 'block';
            document.getElementById('projects-section').scrollIntoView({ behavior: 'smooth' });
        } else if (deleteButton && window.confirm('Excluir este projeto?')) {
            try {
                const { error } = await supabase
                    .from('projects')
                    .delete()
                    .eq('id', deleteButton.dataset.deleteProject);
                if (error) throw error;
                showToast('Projeto excluído');
                await loadProjects();
            } catch (error) {
                console.error('Unable to delete project:', error);
                showToast(error.message || 'Erro ao excluir projeto', true);
            }
        }
    });

    cancelProjectButton.addEventListener('click', () => {
        projectForm.reset();
        projectId.value = '';
        projectImage.value = '';
        projectImagePreview.style.display = 'none';
        projectImagePreviewImg.src = '';
        saveProjectButton.innerHTML = 'Adicionar Projeto <i class="ph ph-plus"></i>';
        cancelProjectButton.style.display = 'none';
    });

    projectForm.addEventListener('submit', async (event) => {
        event.preventDefault();
        const editing = Boolean(projectId.value);
        const originalText = editing
            ? 'Atualizar Projeto <i class="ph ph-check"></i>'
            : 'Adicionar Projeto <i class="ph ph-plus"></i>';
        setLoading(saveProjectButton, true, originalText);
        try {
            let imageUrl = projectImage.value;
            if (projectImageFile.files[0]) {
                imageUrl = await uploadFile(projectImageFile.files[0], 'project-image');
            }
            const project = {
                title: document.getElementById('project-title').value,
                subtitle: document.getElementById('project-subtitle').value,
                description: document.getElementById('project-desc').value,
                tags: document.getElementById('project-tags').value.split(',').map((tag) => tag.trim()).filter(Boolean),
                link: document.getElementById('project-link').value,
                image_url: imageUrl || null,
            };
            const result = editing
                ? await supabase.from('projects').update(project).eq('id', projectId.value)
                : await supabase.from('projects').insert(project);
            if (result.error) throw result.error;
            showToast(editing ? 'Projeto atualizado' : 'Projeto adicionado');
            cancelProjectButton.click();
            await loadProjects();
        } catch (error) {
            console.error('Unable to save project:', error);
            showToast(error.message || 'Erro ao salvar projeto', true);
        } finally {
            setLoading(saveProjectButton, false, originalText);
        }
    });

    const skillForm = document.getElementById('skill-form');
    const skillId = document.getElementById('skill-id');
    const saveSkillButton = document.getElementById('save-skill-btn');
    const cancelSkillButton = document.getElementById('cancel-skill-btn');
    const skillsList = document.getElementById('skills-list');
    let skills = [];

    const loadSkills = async () => {
        try {
            const { data, error } = await supabase
                .from('skills')
                .select('*')
                .order('display_order', { ascending: true });
            if (error) throw error;
            skills = data;
            skillsList.innerHTML = skills.map((skill) => `
                <div class="item-card">
                    <div class="item-info">
                        <h4>${escapeHtml(skill.name)}</h4>
                        <p>${escapeHtml(skill.category)}</p>
                    </div>
                    <div class="item-actions">
                        <button class="btn-icon" data-edit-skill="${escapeHtml(skill.id)}" aria-label="Editar habilidade"><i class="ph ph-pencil"></i></button>
                        <button class="btn-icon btn-icon--delete" data-delete-skill="${escapeHtml(skill.id)}" aria-label="Excluir habilidade"><i class="ph ph-trash"></i></button>
                    </div>
                </div>
            `).join('');
        } catch (error) {
            console.error('Unable to load skills:', error);
            showToast('Erro ao carregar habilidades', true);
        }
    };

    skillsList.addEventListener('click', async (event) => {
        const editButton = event.target.closest('[data-edit-skill]');
        const deleteButton = event.target.closest('[data-delete-skill]');
        if (editButton) {
            const skill = skills.find((item) => item.id === editButton.dataset.editSkill);
            if (!skill) return;
            skillId.value = skill.id;
            document.getElementById('skill-name').value = skill.name;
            document.getElementById('skill-category').value = skill.category;
            document.getElementById('skill-icon').value = skill.icon || '';
            saveSkillButton.innerHTML = 'Atualizar <i class="ph ph-check"></i>';
            cancelSkillButton.style.display = 'block';
        } else if (deleteButton && window.confirm('Excluir habilidade?')) {
            try {
                const { error } = await supabase
                    .from('skills')
                    .delete()
                    .eq('id', deleteButton.dataset.deleteSkill);
                if (error) throw error;
                showToast('Habilidade excluída');
                await loadSkills();
            } catch (error) {
                console.error('Unable to delete skill:', error);
                showToast(error.message || 'Erro ao excluir habilidade', true);
            }
        }
    });

    cancelSkillButton.addEventListener('click', () => {
        skillForm.reset();
        skillId.value = '';
        saveSkillButton.innerHTML = 'Adicionar Habilidade <i class="ph ph-plus"></i>';
        cancelSkillButton.style.display = 'none';
    });

    skillForm.addEventListener('submit', async (event) => {
        event.preventDefault();
        const editing = Boolean(skillId.value);
        const originalText = editing
            ? 'Atualizar <i class="ph ph-check"></i>'
            : 'Adicionar Habilidade <i class="ph ph-plus"></i>';
        setLoading(saveSkillButton, true, originalText);
        try {
            const skill = {
                name: document.getElementById('skill-name').value,
                category: document.getElementById('skill-category').value,
                icon: document.getElementById('skill-icon').value,
            };
            const result = editing
                ? await supabase.from('skills').update(skill).eq('id', skillId.value)
                : await supabase.from('skills').insert(skill);
            if (result.error) throw result.error;
            showToast(editing ? 'Habilidade atualizada' : 'Habilidade adicionada');
            cancelSkillButton.click();
            await loadSkills();
        } catch (error) {
            console.error('Unable to save skill:', error);
            showToast(error.message || 'Erro ao salvar habilidade', true);
        } finally {
            setLoading(saveSkillButton, false, originalText);
        }
    });

    const resumeFileInput = document.getElementById('resume-file');
    const uploadResumeButton = document.getElementById('upload-resume-btn');
    const uploadProjectImageButton = document.getElementById('upload-project-image-btn');
    uploadResumeButton.addEventListener('click', () => resumeFileInput.click());
    uploadProjectImageButton.addEventListener('click', () => projectImageFile.click());

    resumeFileInput.addEventListener('change', async () => {
        const file = resumeFileInput.files[0];
        if (!file) return;
        setLoading(uploadResumeButton, true, '<i class="ph ph-upload-simple"></i> Upload');
        try {
            settingsFields.resume_link.value = await uploadFile(file, 'resume');
            showToast('Currículo carregado com sucesso!');
        } catch (error) {
            console.error('Unable to upload resume:', error);
            showToast(error.message || 'Erro ao fazer upload do currículo', true);
        } finally {
            setLoading(uploadResumeButton, false, '<i class="ph ph-upload-simple"></i> Upload');
            resumeFileInput.value = '';
        }
    });

    projectImageFile.addEventListener('change', () => {
        const file = projectImageFile.files[0];
        if (!file) return;
        projectImagePreview.style.display = 'block';
        projectImagePreviewImg.src = URL.createObjectURL(file);
        uploadProjectImageButton.innerHTML = '<i class="ph ph-image"></i> Alterar Imagem';
    });

    loadSettings();
    loadProjects();
    loadSkills();
});
