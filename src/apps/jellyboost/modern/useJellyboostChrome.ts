import { useUserTheme } from 'hooks/useUserTheme';

/** Whether a theme draws the Jellyboost chrome (JellyboostNav and the glass top bar). */
export const isJellyboostTheme = (themeId?: string) => Boolean(themeId?.startsWith('jellyboost'));

/**
 * Whether the modern layout draws the Jellyboost chrome in place of its own app bar and drawer: under the
 * Jellyboost themes only, every other theme keeps web's modern chrome as it ships.
 */
export function useJellyboostChrome() {
    const { theme } = useUserTheme();
    return isJellyboostTheme(theme);
}
