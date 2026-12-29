// By its path, as the package does not offer this file for import.
import license from '../../../node_modules/@fontsource-variable/hanken-grotesk/LICENSE?raw';

/** The license of the font has to come with it. */
export const GET = () => new Response(license);
