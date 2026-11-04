import { describe, expect, it } from 'vitest';

import { JELLYBOOST_DISCOVER_SECTION as D, JELLYBOOST_LEAVING_SECTION as L, JELLYBOOST_RECOMMENDED_SECTION as R, withJellyboostSections } from './homeSections';

const base = [ 'smalllibrarytiles', 'resume', 'nextup', 'latestmedia', 'none' ];
const home = (patch = {}) => ({ show: true, position: -1, recommendations: true, ...patch });

describe('withJellyboostSections', () => {
    it('puts the rows after every home section by default, recommendations first', () => {
        expect(withJellyboostSections(base, home())).toEqual([ ...base, R, D ]);
    });

    it('inserts after section N', () => {
        expect(withJellyboostSections(base, home({ position: 0 }))).toEqual([ 'smalllibrarytiles', R, D, 'resume', 'nextup', 'latestmedia', 'none' ]);
        expect(withJellyboostSections(base, home({ position: 99 }))).toEqual([ ...base, R, D ]);
    });

    it('adds only what the admin turned on', () => {
        expect(withJellyboostSections(base, home({ recommendations: false }))).toEqual([ ...base, D ]);
        expect(withJellyboostSections(base, home({ show: false }))).toEqual([ ...base, R ]);
        expect(withJellyboostSections(base, home({ show: false, recommendations: false }))).toBe(base);
    });

    it('puts "Leaving Jellyboost soon" first of all, only when something is leaving', () => {
        expect(withJellyboostSections(base, home({ leaving: true }))).toEqual([ L, ...base, R, D ]);
        expect(withJellyboostSections(base, home({ leaving: true, position: 0 }))).toEqual([ L, 'smalllibrarytiles', R, D, 'resume', 'nextup', 'latestmedia', 'none' ]);
        expect(withJellyboostSections(base, home({ leaving: false }))).toEqual([ ...base, R, D ]);
    });

    it('shows the leaving row even when both Discover rows are off', () => {
        expect(withJellyboostSections(base, home({ leaving: true, show: false, recommendations: false }))).toEqual([ L, ...base ]);
    });

    it('leaves the home page alone when the settings are unknown', () => {
        expect(withJellyboostSections(base, null)).toBe(base);
        expect(withJellyboostSections(base, undefined)).toBe(base);
    });

    it('does not modify its input', () => {
        const input = [ ...base ];
        withJellyboostSections(input, home());
        expect(input).toEqual(base);
    });
});
