import type { ColorSystemOptions } from '@mui/material/styles';
import merge from 'lodash-es/merge';

import { buildCustomColorScheme } from 'themes/utils';

import light from '../light';

// JELLYBOOST: values mirror the tokens in themes/jellyboost/_tokens.scss
/** The Jellyboost Light color scheme, on top of the stock light scheme as its stylesheet is. */
const theme = buildCustomColorScheme(merge<ColorSystemOptions, ColorSystemOptions, ColorSystemOptions>(
    {},
    light,
    {
        palette: {
            mode: 'light',
            primary: {
                main: '#0089b8'
            },
            secondary: {
                main: '#9a4db4'
            },
            error: {
                main: '#b3261e'
            },
            background: {
                default: '#eef1f7',
                paper: '#fff'
            },
            AppBar: {
                defaultBg: '#fff'
            }
        }
    }
));

export default theme;
