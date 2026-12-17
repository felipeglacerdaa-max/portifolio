import { supabase } from './supabase-client.js';

const escapeHtml = (value) => String(value ?? '').replace(/[&<>"']/g, (character) => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;',
}[character]));

const safeUrl = (value) => {
    if (!value) return '';
    try {
        const url = new URL(value, window.location.origin);
        return ['http:', 'https:'].includes(url.protocol) ? url.href : '';
    } catch {
        return '';
    }
};

const renderProjects = (projects, container) => {
    container.innerHTML = projects.map((project) => {
        const imageUrl = safeUrl(project.image_url);
        const projectUrl = safeUrl(project.link);
        return `
            <article class="projects__card reveal-up">
                <div class="projects__image-wrapper">
                    ${imageUrl
                ? `<img src="${escapeHtml(imageUrl)}" alt="${escapeHtml(project.title)}" class="projects__img">`
                : '<div class="projects__img-placeholder" style="background: linear-gradient(135deg, #1e293b, #0f172a);"></div>'}
                </div>
                <div class="projects__content">
                    <span class="projects__subtitle">${escapeHtml(project.subtitle)}</span>
                    <h3 class="projects__title">${escapeHtml(project.title)}</h3>
                    <p class="projects__description">${escapeHtml(project.description)}</p>
                    <div class="projects__tags">
                        ${(project.tags ?? []).map((tag) => `<span class="projects__tag">${escapeHtml(tag)}</span>`).join('')}
                    </div>
                    ${projectUrl ? `<a href="${escapeHtml(projectUrl)}" target="_blank" rel="noopener noreferrer" class="projects__button">Ver Projeto <i class="ph ph-arrow-up-right"></i></a>` : ''}
                </div>
            </article>
        `;
    }).join('');
};

const renderSkills = (skills, container) => {
    const categories = {
        Frontend: skills.filter((skill) => skill.category === 'Frontend'),
        Backend: skills.filter((skill) => skill.category === 'Backend'),
    };

    container.innerHTML = Object.entries(categories).map(([category, items]) => `
        <div class="skills__content reveal-up">
            <h3 class="skills__title">${category === 'Backend' ? 'Backend & Ferramentas' : category}</h3>
            <div class="skills__box">
                ${items.map((skill) => `
                    <div class="skills__item">
                        <i class="${escapeHtml(skill.icon || 'ph ph-code')}"></i> ${escapeHtml(skill.name)}
                    </div>
                `).join('')}
            </div>
        </div>
    `).join('');
};

const initReveal = () => {
    const observer = new IntersectionObserver((entries, currentObserver) => {
        entries.forEach((entry) => {
            if (entry.isIntersecting) {
                entry.target.classList.add('active');
                currentObserver.unobserve(entry.target);
            }
        });
    }, { threshold: 0.15 });

    document.querySelectorAll('.reveal-up').forEach((element) => observer.observe(element));
};

document.addEventListener('DOMContentLoaded', async () => {
    const projectsContainer = document.getElementById('projects-container');
    const skillsContainer = document.getElementById('skills-container');
    const emailElement = document.querySelector('#display-email span');
    const phoneElement = document.querySelector('#display-phone span');
    const contactButton = document.getElementById('main-contact-btn');
    const resumeButton = document.getElementById('resume-btn');

    try {
        const [
            { data: settings, error: settingsError },
            { data: projects, error: projectsError },
            { data: skills, error: skillsError },
        ] = await Promise.all([
            supabase.from('portfolio_settings').select('*').limit(1).maybeSingle(),
            supabase.from('projects').select('*').order('display_order', { ascending: true }),
            supabase.from('skills').select('*').order('display_order', { ascending: true }),
        ]);
        if (settingsError) throw settingsError;
        if (projectsError) throw projectsError;
        if (skillsError) throw skillsError;
        const portfolioSettings = settings || {};

        if (portfolioSettings.email) {
            document.querySelectorAll('a[href^="mailto:"]').forEach((link) => {
                link.href = `mailto:${encodeURIComponent(portfolioSettings.email)}`;
            });
            if (emailElement) emailElement.textContent = portfolioSettings.email;
            if (contactButton) contactButton.href = `mailto:${encodeURIComponent(portfolioSettings.email)}`;
        }
        if (portfolioSettings.phone_number && phoneElement) phoneElement.textContent = portfolioSettings.phone_number;

        const githubUrl = safeUrl(portfolioSettings.github_url);
        const linkedinUrl = safeUrl(portfolioSettings.linkedin_url);
        if (githubUrl) document.querySelectorAll('a[href*="github.com"]').forEach((link) => { link.href = githubUrl; });
        if (linkedinUrl) document.querySelectorAll('a[href*="linkedin.com"]').forEach((link) => { link.href = linkedinUrl; });

        const resumeUrl = safeUrl(portfolioSettings.resume_link);
        if (resumeUrl && resumeButton) {
            resumeButton.href = resumeUrl;
            resumeButton.style.display = 'inline-flex';
        }

        if (projectsContainer) renderProjects(projects || [], projectsContainer);
        if (skillsContainer) renderSkills(skills || [], skillsContainer);
        initReveal();
    } catch (error) {
        console.error('Unable to load portfolio content:', error);
    }
});
