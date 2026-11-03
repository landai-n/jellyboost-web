import ChevronRightIcon from '@mui/icons-material/ChevronRight';
import Box from '@mui/material/Box';
import Link from '@mui/material/Link';
import Typography from '@mui/material/Typography';
import classNames from 'classnames';
import React, { type FC, type PropsWithChildren } from 'react';

import ItemsContainer from 'elements/emby-itemscontainer/ItemsContainer';
import Scroller from 'elements/emby-scroller/Scroller';

interface DiscoverSectionProps {
    title: string
    /** Makes the title a link ("see all"). */
    url?: string
    subtitle?: string
    className?: string
    /** Already inside a `verticalSection` (a home section slot): do not add the section margin twice. */
    nested?: boolean
}

/**
 * A titled, horizontally scrolling row, in jellyfin-web's section style: the stock `Scroller` and
 * `ItemsContainer` under a `sectionTitle` header. The header is `SectionContainer`'s, except that the
 * link is shown whatever the number of cards, and a subtitle can follow the title.
 */
const DiscoverSection: FC<PropsWithChildren<DiscoverSectionProps>> = ({ title, url, subtitle, className, nested, children }) => (
    <Box className={classNames({ verticalSection: !nested }, 'jellyboost-discover-section', className)}>
        <Box className='sectionTitleContainer sectionTitleContainer-cards padded-left'>
            {url ? (
                <Link className='clearLink button-flat sectionTitleTextButton' underline='none' href={url}>
                    <Typography className='sectionTitle sectionTitle-cards' variant='h2'>{title}</Typography>
                    <ChevronRightIcon sx={{ pt: '5px' }} />
                </Link>
            ) : (
                <Typography className='sectionTitle sectionTitle-cards' variant='h2'>{title}</Typography>
            )}
            {subtitle && (
                <Typography component='span' variant='body2' sx={{ ml: 1.5, opacity: 0.7, alignSelf: 'center' }}>
                    {subtitle}
                </Typography>
            )}
        </Box>
        <Scroller>
            <ItemsContainer
                className='scrollSlider'
                isContextMenuEnabled={false}
                isMultiSelectEnabled={false}
            >
                {children}
            </ItemsContainer>
        </Scroller>
    </Box>
);

export default DiscoverSection;
