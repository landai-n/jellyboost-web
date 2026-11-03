import { useThemes } from './useThemes';
import { useUserSettings } from './useUserSettings';

// JELLYBOOST: Jellyboost is the default theme
export const FALLBACK_THEME_ID = 'jellyboost';

export function useUserTheme() {
    const { theme, dashboardTheme } = useUserSettings();
    const { defaultTheme } = useThemes();

    return {
        theme: theme || defaultTheme?.id || FALLBACK_THEME_ID,
        dashboardTheme: dashboardTheme || defaultTheme?.id || FALLBACK_THEME_ID
    };
}
