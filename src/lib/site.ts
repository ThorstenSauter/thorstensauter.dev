export const site = {
  name: 'Thorsten Sauter',
  description: 'Thorsten Sauter is a software developer working mainly with .NET. Projects and notes on .NET, Azure and automation.',
  github: 'https://github.com/ThorstenSauter',
  linkedin: 'https://www.linkedin.com/in/thorsten-sauter/',
};

// Drafts show up in development and in pull request previews, never in production.
export const showDrafts = import.meta.env.DEV || import.meta.env.PUBLIC_SHOW_DRAFTS === 'true';

// Shown in the Impressum. A production build fails while any of these is empty.
export const legal = {
  street: 'Neuhauser Str. 74',
  city: '78532 Tuttlingen',
  email: 'Thorsten.Sauter@gmail.com',
};

// Values from https://giscus.app. Comments and their privacy section are hidden while categoryId is empty.
export const giscus = {
  repo: 'ThorstenSauter/thorstensauter.dev',
  repoId: 'R_kgDOLTKX7Q',
  category: 'Blog comments',
  categoryId: 'DIC_kwDOLTKX7c4DOnOi',
};
