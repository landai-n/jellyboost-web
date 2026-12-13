import { createTheme } from '@mui/material/styles';

import { DEFAULT_THEME_OPTIONS } from './_base/theme';
import appletv from './appletv';
import blueradiance from './blueradiance';
import dark from './dark';
import jellyboost from './jellyboost'; // JELLYBOOST: Jellyboost themes
import jellyboostLight from './jellyboost-light'; // JELLYBOOST: Jellyboost themes
import light from './light';
import purplehaze from './purplehaze';
import wmc from './wmc';

/** The default theme containing all color scheme variants. */
const DEFAULT_THEME = createTheme({
    cssVariables: {
        cssVarPrefix: 'jf',
        colorSchemeSelector: '[data-theme="%s"]',
        disableCssColorScheme: true
    },
    defaultColorScheme: 'dark',
    ...DEFAULT_THEME_OPTIONS,
    colorSchemes: {
        // JELLYBOOST: Jellyboost schemes
        jellyboost,
        'jellyboost-light': jellyboostLight,
        appletv,
        blueradiance,
        dark,
        light,
        purplehaze,
        wmc
    }
});

export default DEFAULT_THEME;
