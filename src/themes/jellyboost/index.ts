import type { ColorSystemOptions } from '@mui/material/styles';
import merge from 'lodash-es/merge';

import { buildCustomColorScheme } from 'themes/utils';

import dark from '../dark';

// JELLYBOOST: values mirror the tokens in themes/jellyboost/_tokens.scss
/** The Jellyboost color scheme (dark), on top of the stock dark scheme as its stylesheet is. */
const theme = buildCustomColorScheme(merge<ColorSystemOptions, ColorSystemOptions, ColorSystemOptions>(
    {},
    dark,
    {
        palette: {
            primary: {
                main: '#00a4dc'
            },
            secondary: {
                main: '#aa5cc3'
            },
            error: {
                main: '#cf6679'
            },
            background: {
                default: '#101010',
                paper: '#202020'
            },
            AppBar: {
                defaultBg: '#202020'
            }
        }
    }
));

export default theme;
