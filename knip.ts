import type { KnipConfig } from 'knip';

const config: KnipConfig = {
    entry: ["src/orcka.ts"],
    project: ["src/**/*.{js,ts}"],    
};

export default config;