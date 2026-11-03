import { StorageManager } from '@mui/material/styles';

// JELLYBOOST: current theme lookup, see ThemeStorageManager.get
import skinManager from 'scripts/themeManager';
import Events, { type Event } from 'utils/events';
import { EventType } from 'constants/eventType';

/**
 * A custom MUI StorageManager.
 *
 * Since we switch the theme based on the current page, we handle getting/setting the current theme via autoTheme +
 * themeManager. We need to implement `subscribe` so MUI is aware of theme changes though otherwise the `useTheme` hook
 * will always return the default theme.
 */
export const ThemeStorageManager: StorageManager = () => ({
    // JELLYBOOST: autoThemes applies the saved/default theme before React mounts and fires THEME_CHANGE before MUI
    // subscribes. Start from that theme, otherwise MUI overwrites data-theme with its 'dark' default and any
    // non-dark default theme (Jellyboost) is never applied on first load.
    get: defaultValue => skinManager.getCurrentThemeId() || defaultValue,
    set: () => { /* no-op */ },
    subscribe: handler => {
        const wrappedHandler = (_e: Event, value: string) => handler(value);
        Events.on(document, EventType.THEME_CHANGE, wrappedHandler);
        return () => Events.off(document, EventType.THEME_CHANGE, wrappedHandler);
    }
});
