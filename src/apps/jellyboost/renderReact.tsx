import { ThemeProvider } from '@mui/material/styles';
import { QueryClientProvider } from '@tanstack/react-query';
import React from 'react';
import { createRoot } from 'react-dom/client';

import { ApiProvider } from 'hooks/useApi';
import { UserSettingsProvider } from 'hooks/useUserSettings';
import { WebConfigProvider } from 'hooks/useWebConfig';
import appTheme from 'themes/themes';
import { ThemeStorageManager } from 'themes/themeStorageManager';
import { queryClient } from 'utils/query/queryClient';

const Providers: React.FC<React.PropsWithChildren> = ({ children }) => (
    <QueryClientProvider client={queryClient}>
        <ApiProvider>
            <UserSettingsProvider>
                <WebConfigProvider>
                    {/* the same theme source as the router's layout, so a light theme stays light here */}
                    <ThemeProvider theme={appTheme} defaultMode='dark' storageManager={ThemeStorageManager}>
                        {children}
                    </ThemeProvider>
                </WebConfigProvider>
            </UserSettingsProvider>
        </ApiProvider>
    </QueryClientProvider>
);

/**
 * Mounts a React component into an element of the legacy (non-React) UI, such as a home tab or a home
 * section, with the app's providers. Like `renderComponent` in `utils/reactUtils`, but with the
 * theme picked from the user's theme instead of a fixed dark default. Returns the unmount function.
 */
export function renderInLegacyView<P extends object>(
    Component: React.FC<P>,
    props: P,
    element: HTMLElement
): () => void {
    const root = createRoot(element);
    root.render(
        <Providers>
            <Component {...props} />
        </Providers>
    );

    // unmounting while React renders (nested roots) is an error: https://github.com/facebook/react/issues/25675
    return () => {
        setTimeout(() => root.unmount());
    };
}
