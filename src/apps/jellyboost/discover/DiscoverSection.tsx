import ChevronRightIcon from '@mui/icons-material/ChevronRight';
import classNames from 'classnames';
import React, { type FC, type PropsWithChildren } from 'react';

import ItemsContainer from 'elements/emby-itemscontainer/ItemsContainer';
import Scroller from 'elements/emby-scroller/Scroller';

import './discover.scss';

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
    <div className={classNames({ verticalSection: !nested }, 'dscv-root', 'dscv-row', 'jellyboost-discover-section', className)}>
        <div className='sectionTitleContainer sectionTitleContainer-cards padded-left'>
            {url ? (
                <a className='button-flat sectionTitleTextButton dscv-seeall' href={url}>
                    <h2 className='sectionTitle sectionTitle-cards'>{title}</h2>
                    <ChevronRightIcon />
                </a>
            ) : (
                <h2 className='sectionTitle sectionTitle-cards'>{title}</h2>
            )}
            {subtitle && <span className='dscv-sub'>{subtitle}</span>}
        </div>
        {/* the wheel and trackpad scroll the row, as on jellyfin-web's own rows (emby-scroller's data-mousewheel defaults on, Scroller's off) */}
        <Scroller isMouseWheelEnabled>
            <ItemsContainer
                className='scrollSlider'
                isContextMenuEnabled={false}
                isMultiSelectEnabled={false}
            >
                {children}
            </ItemsContainer>
        </Scroller>
    </div>
);

export default DiscoverSection;
