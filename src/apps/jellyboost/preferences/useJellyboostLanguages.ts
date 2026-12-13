import { useQuery } from '@tanstack/react-query';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';

import confirm from 'components/confirm/confirm';
import toast from 'components/toast/toast';
import { useApi } from 'hooks/useApi';
import globalize from 'lib/globalize';
import { queryClient } from 'utils/query/queryClient';

import {
    applyTrackLanguageOffer,
    type Culture,
    getUserLanguages,
    initialUnderstood,
    setUserLanguages,
    trackLanguageOffer,
    trackLanguageOfferKey,
    uniqueCultures,
    type UserLanguages
} from 'jellyboost/languages/settings';
import { languageName } from 'jellyboost/releases/tracks';

const QUERY_KEY = 'JellyboostUserLanguages';

/** The languages section of the modern display preferences: what it shows, what is picked, and its save. */
export interface JellyboostLanguages {
    /** Every language, once each, named in the interface language; empty until loaded or when the server has none. */
    cultures: Culture[]
    /** The saved languages; undefined until loaded, or when the server is not a Jellyboost one. */
    saved?: UserLanguages
    /** The metadata language picked; '' is the library default. */
    metadataLanguage: string
    setMetadataLanguage: (language: string) => void
    /** The languages ticked, in the order shown. */
    understood: string[]
    setUnderstood: (languages: string[]) => void
    /** Saves the languages, then offers the new metadata language for the empty audio and subtitle preferences. */
    save: () => Promise<void>
}

/**
 * JELLYBOOST: the per-user languages of the legacy display settings (components/displaySettings), for the modern
 * layout's display preferences page. They live on the server, so every client follows them.
 */
export function useJellyboostLanguages(): JellyboostLanguages {
    const [ urlParams ] = useSearchParams();
    const userId = urlParams.get('userId') ?? undefined;
    const { __legacyApiClient__: apiClient } = useApi();
    const locale = globalize.getCurrentLocale() ?? 'en-us';

    const { data } = useQuery({
        // the release panel keeps the languages alone under [ QUERY_KEY, userId ]; saving invalidates both
        queryKey: [ QUERY_KEY, userId, 'cultures' ],
        queryFn: async () => {
            const [ allCultures, languages ] = await Promise.all([
                apiClient!.getCultures() as Promise<Culture[]>,
                getUserLanguages(apiClient!, userId!)
            ]);
            return { allCultures, languages };
        },
        enabled: !!apiClient && !!userId,
        retry: false
    });

    const cultures = useMemo(() => (data ? uniqueCultures(data.allCultures, locale) : []), [ data, locale ]);
    const [ metadataLanguage, setMetadataLanguage ] = useState('');
    const [ understood, setUnderstood ] = useState<string[]>([]);

    useEffect(() => {
        if (!data) return;
        const { languages } = data;
        setMetadataLanguage(languages.MetadataLanguage || '');
        // the library default reads as the library language
        const language = languages.MetadataLanguage || languages.LibraryLanguages[0] || '';
        setUnderstood(initialUnderstood(languages.UnderstoodLanguages, language, cultures));
    }, [ data, cultures ]);

    const save = useCallback(async () => {
        if (!data || !apiClient || !userId) return;
        const previous = data.languages.MetadataLanguage || null;
        const next = metadataLanguage || null;
        try {
            await setUserLanguages(apiClient, userId, next, understood);
        } catch (err) {
            console.warn('[Jellyboost] languages not saved', err);
            return;
        }
        // titles and their order changed: lists cached in this tab are stale
        await queryClient.invalidateQueries(previous === next ? { queryKey: [ QUERY_KEY ] } : undefined);

        // a new metadata language offers itself for the audio and subtitle preferences left empty; never set silently
        const user = await apiClient.getUser(userId);
        const configuration = user.Configuration;
        const offer = configuration && trackLanguageOffer(next, previous, configuration, data.allCultures);
        if (!offer || !configuration) return;
        try {
            await confirm({
                title: globalize.translate('JellyboostTrackLanguagesTitle'),
                text: globalize.translate(trackLanguageOfferKey(offer), languageName(offer.language, locale)),
                confirmText: globalize.translate('JellyboostTrackLanguagesYes'),
                cancelText: globalize.translate('JellyboostTrackLanguagesNo')
            });
        } catch {
            return; // declined: nothing changes
        }
        try {
            applyTrackLanguageOffer(configuration, offer);
            await apiClient.updateUserConfiguration(userId, configuration);
            toast(globalize.translate('JellyboostTrackLanguagesSaved'));
        } catch (err) {
            console.warn('[Jellyboost] track language preferences not saved', err);
        }
    }, [ apiClient, data, locale, metadataLanguage, understood, userId ]);

    return {
        cultures,
        saved: data?.languages,
        metadataLanguage,
        setMetadataLanguage,
        understood,
        setUnderstood,
        save
    };
}
