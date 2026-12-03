import config from './playwright.config';
export default { ...config, projects: [{ name: 'chrome', use: { ...config.use, channel: 'chrome' } }] };
