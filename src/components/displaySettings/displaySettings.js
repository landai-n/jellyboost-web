import escapeHtml from 'escape-html';

import { AppFeature } from 'constants/appFeature';
import { PluginType } from 'constants/pluginType';
import { getUserQuery } from 'hooks/api/useUser';
import { ServerConnections } from 'lib/jellyfin-apiclient';
import { queryClient } from 'utils/query/queryClient';

import browser from '../../scripts/browser';
import layoutManager from '../layoutManager';
import { pluginManager } from '../pluginManager';
import { appHost } from '../apphost';
import focusManager from '../focusManager';
import datetime from '../../scripts/datetime';
import globalize from '../../lib/globalize';
import loading from '../loading/loading';
import skinManager from '../../scripts/themeManager';
import Events from '../../utils/events.ts';
import toast from '../toast/toast';

import template from './displaySettings.template.html';

import '../../elements/emby-select/emby-select';
import '../../elements/emby-checkbox/emby-checkbox';
import '../../elements/emby-button/emby-button';
import '../../elements/emby-textarea/emby-textarea';
// JELLYBOOST: per-user languages
import confirm from '../confirm/confirm';
import {
    applyTrackLanguageOffer,
    baseLanguage,
    getUserLanguages,
    initialUnderstood,
    interfaceLanguageFor,
    libraryLanguageNames,
    metadataLanguageOptions,
    readUnderstood,
    setUserLanguages,
    trackLanguageOffer,
    trackLanguageOfferKey,
    understoodLanguagesHtml,
    uniqueCultures
} from '../../jellyboost/languages/settings';
import { languageName } from '../../jellyboost/releases/tracks';

function fillThemes(select, selectedTheme) {
    skinManager.getThemes().then(themes => {
        select.innerHTML = themes.map(t => {
            return `<option value="${t.id}">${escapeHtml(t.name)}</option>`;
        }).join('');

        // get default theme
        const defaultTheme = themes.find(theme => theme.default);

        // set the current theme
        select.value = selectedTheme || defaultTheme.id;
    });
}

function loadScreensavers(context, userSettings) {
    const selectScreensaver = context.querySelector('.selectScreensaver');
    const options = pluginManager.ofType(PluginType.Screensaver).map(plugin => {
        return {
            name: globalize.translate(plugin.name),
            value: plugin.id
        };
    });

    options.unshift({
        name: globalize.translate('None'),
        value: 'none'
    });

    selectScreensaver.innerHTML = options.map(o => {
        return `<option value="${o.value}">${escapeHtml(o.name)}</option>`;
    }).join('');

    selectScreensaver.value = userSettings.screensaver();

    if (!selectScreensaver.value) {
        // TODO: set the default instead of none
        selectScreensaver.value = 'none';
    }
}

function showOrHideMissingEpisodesField(context) {
    if (browser.tizen || browser.web0s) {
        context.querySelector('.fldDisplayMissingEpisodes').classList.add('hide');
        return;
    }

    context.querySelector('.fldDisplayMissingEpisodes').classList.remove('hide');
}

function loadForm(context, user, userSettings) {
    if (appHost.supports(AppFeature.DisplayLanguage)) {
        context.querySelector('.languageSection').classList.remove('hide');
    } else {
        context.querySelector('.languageSection').classList.add('hide');
    }

    if (appHost.supports(AppFeature.DisplayMode)) {
        context.querySelector('.fldDisplayMode').classList.remove('hide');
    } else {
        context.querySelector('.fldDisplayMode').classList.add('hide');
    }

    if (appHost.supports(AppFeature.ExternalLinks)) {
        context.querySelector('.learnHowToContributeContainer').classList.remove('hide');
    } else {
        context.querySelector('.learnHowToContributeContainer').classList.add('hide');
    }

    context.querySelector('.selectDashboardThemeContainer').classList.toggle('hide', !user.Policy.IsAdministrator);
    context.querySelector('.txtSlideshowIntervalContainer').classList.remove('hide');

    if (appHost.supports(AppFeature.Screensaver)) {
        context.querySelector('.selectScreensaverContainer').classList.remove('hide');
        context.querySelector('.txtBackdropScreensaverIntervalContainer').classList.remove('hide');
        context.querySelector('.txtScreensaverTimeContainer').classList.remove('hide');
    } else {
        context.querySelector('.selectScreensaverContainer').classList.add('hide');
        context.querySelector('.txtBackdropScreensaverIntervalContainer').classList.add('hide');
        context.querySelector('.txtScreensaverTimeContainer').classList.add('hide');
    }

    if (datetime.supportsLocalization()) {
        context.querySelector('.fldDateTimeLocale').classList.remove('hide');
    } else {
        context.querySelector('.fldDateTimeLocale').classList.add('hide');
    }

    fillThemes(context.querySelector('#selectTheme'), userSettings.theme());
    fillThemes(context.querySelector('#selectDashboardTheme'), userSettings.dashboardTheme());

    loadScreensavers(context, userSettings);

    context.querySelector('#txtBackdropScreensaverInterval').value = userSettings.backdropScreensaverInterval();
    context.querySelector('#txtSlideshowInterval').value = userSettings.slideshowInterval();
    context.querySelector('#txtScreensaverTime').value = userSettings.screensaverTime();

    context.querySelector('.chkDisplayMissingEpisodes').checked = user.Configuration.DisplayMissingEpisodes || false;

    context.querySelector('#chkThemeSong').checked = userSettings.enableThemeSongs();
    context.querySelector('#chkThemeVideo').checked = userSettings.enableThemeVideos();
    context.querySelector('#chkFadein').checked = userSettings.enableFastFadein();
    context.querySelector('#chkBlurhash').checked = userSettings.enableBlurhash();
    context.querySelector('#chkBackdrops').checked = userSettings.enableBackdrops();
    context.querySelector('#chkDetailsBanner').checked = userSettings.detailsBanner();

    context.querySelector('#chkDisableCustomCss').checked = userSettings.disableCustomCss();
    context.querySelector('#txtLocalCustomCss').value = userSettings.customCss();

    context.querySelector('#selectLanguage').value = userSettings.language() || '';
    context.querySelector('.selectDateTimeLocale').value = userSettings.dateTimeLocale() || '';

    context.querySelector('#txtLibraryPageSize').value = userSettings.libraryPageSize();

    context.querySelector('#txtMaxDaysForNextUp').value = userSettings.maxDaysForNextUp();
    context.querySelector('#chkRewatchingNextUp').checked = userSettings.enableRewatchingInNextUp();
    context.querySelector('#chkUseEpisodeImagesInNextUp').checked = userSettings.useEpisodeImagesInNextUpAndResume();

    context.querySelector('.selectLayout').value = layoutManager.getSavedLayout() || '';

    showOrHideMissingEpisodesField(context);

    loading.hide();
}

// JELLYBOOST: the metadata language and the languages understood live on the server, so every client follows them
function loadLanguages(context, apiClient, userId) {
    const fields = [ '.fldJellyboostMetadataLanguage', '.fldJellyboostUnderstoodLanguages' ].map(f => context.querySelector(f));
    context.jellyboostLanguages = null;
    return Promise.all([ apiClient.getCultures(), getUserLanguages(apiClient, userId) ]).then(([ allCultures, languages ]) => {
        const cultures = uniqueCultures(allCultures, globalize.getCurrentLocale());
        const select = context.querySelector('#selectJellyboostMetadataLanguage');
        const libraryDefault = globalize.translate('JellyboostLibraryDefault', libraryLanguageNames(languages.LibraryLanguages, cultures));
        select.innerHTML = metadataLanguageOptions(cultures, libraryDefault);
        select.value = languages.MetadataLanguage || '';
        // the library default reads as the library language
        const language = () => select.value || languages.LibraryLanguages[0] || '';
        context.querySelector('.jellyboostUnderstoodLanguages').innerHTML = understoodLanguagesHtml(cultures,
            initialUnderstood(languages.UnderstoodLanguages, language(), cultures));
        context.jellyboostLanguages = languages;
        context.jellyboostCultures = allCultures;

        // one choice: the interface of this device follows it, unless set to another language under the options
        const interfaceSelect = context.querySelector('#selectLanguage');
        let previous = baseLanguage(language());
        select.addEventListener('change', () => {
            const next = language();
            if (!interfaceSelect.value || baseLanguage(interfaceSelect.value) === previous) {
                const match = interfaceLanguageFor(next, Array.from(interfaceSelect.options, o => o.value));
                if (match) interfaceSelect.value = match;
            }
            const box = context.querySelector(`.chkUnderstoodLanguage[data-lang="${baseLanguage(next)}"]`);
            if (box) box.checked = true;
            previous = baseLanguage(next);
        });
        for (const f of fields) f.classList.remove('hide');
    }).catch(err => {
        console.warn('[Jellyboost] languages unavailable', err);
        for (const f of fields) f.classList.add('hide');
    });
}

function saveLanguages(context, apiClient, userId) {
    const before = context.jellyboostLanguages;
    if (!before) return Promise.resolve();
    const metadataLanguage = context.querySelector('#selectJellyboostMetadataLanguage').value || null;
    return setUserLanguages(apiClient, userId, metadataLanguage, readUnderstood(context)).then(saved => {
        context.jellyboostLanguages = { ...before, ...saved };
        if ((before.MetadataLanguage || null) !== metadataLanguage) {
            // titles and their order changed: lists cached in this tab are stale
            queryClient.clear();
        }
    });
}

// JELLYBOOST: a new metadata language offers itself for the audio and subtitle preferences left empty; never set silently
function offerTrackLanguages(context, user, apiClient, previous) {
    const offer = context.jellyboostLanguages && trackLanguageOffer(
        context.jellyboostLanguages.MetadataLanguage, previous, user.Configuration, context.jellyboostCultures || []);
    if (!offer) return Promise.resolve();
    const locale = globalize.getCurrentLocale();
    return confirm({
        title: globalize.translate('JellyboostTrackLanguagesTitle'),
        text: globalize.translate(trackLanguageOfferKey(offer), languageName(offer.language, locale)),
        confirmText: globalize.translate('JellyboostTrackLanguagesYes'),
        cancelText: globalize.translate('JellyboostTrackLanguagesNo')
    }).then(() => {
        applyTrackLanguageOffer(user.Configuration, offer);
        return apiClient.updateUserConfiguration(user.Id, user.Configuration)
            .then(() => toast(globalize.translate('JellyboostTrackLanguagesSaved')));
    }, () => { /* declined: nothing changes */ });
}

function saveUser(context, user, userSettingsInstance, apiClient) {
    user.Configuration.DisplayMissingEpisodes = context.querySelector('.chkDisplayMissingEpisodes').checked;

    if (appHost.supports(AppFeature.DisplayLanguage)) {
        userSettingsInstance.language(context.querySelector('#selectLanguage').value);
    }

    userSettingsInstance.dateTimeLocale(context.querySelector('.selectDateTimeLocale').value);

    userSettingsInstance.enableThemeSongs(context.querySelector('#chkThemeSong').checked);
    userSettingsInstance.enableThemeVideos(context.querySelector('#chkThemeVideo').checked);
    userSettingsInstance.theme(context.querySelector('#selectTheme').value);
    userSettingsInstance.dashboardTheme(context.querySelector('#selectDashboardTheme').value);
    userSettingsInstance.screensaver(context.querySelector('.selectScreensaver').value);
    userSettingsInstance.backdropScreensaverInterval(context.querySelector('#txtBackdropScreensaverInterval').value);
    userSettingsInstance.slideshowInterval(context.querySelector('#txtSlideshowInterval').value);
    userSettingsInstance.screensaverTime(context.querySelector('#txtScreensaverTime').value);

    userSettingsInstance.libraryPageSize(context.querySelector('#txtLibraryPageSize').value);

    userSettingsInstance.maxDaysForNextUp(context.querySelector('#txtMaxDaysForNextUp').value);
    userSettingsInstance.enableRewatchingInNextUp(context.querySelector('#chkRewatchingNextUp').checked);
    userSettingsInstance.useEpisodeImagesInNextUpAndResume(context.querySelector('#chkUseEpisodeImagesInNextUp').checked);

    userSettingsInstance.enableFastFadein(context.querySelector('#chkFadein').checked);
    userSettingsInstance.enableBlurhash(context.querySelector('#chkBlurhash').checked);
    userSettingsInstance.enableBackdrops(context.querySelector('#chkBackdrops').checked);
    userSettingsInstance.detailsBanner(context.querySelector('#chkDetailsBanner').checked);

    userSettingsInstance.disableCustomCss(context.querySelector('#chkDisableCustomCss').checked);
    userSettingsInstance.customCss(context.querySelector('#txtLocalCustomCss').value);

    if (user.Id === apiClient.getCurrentUserId()) {
        skinManager.setTheme(userSettingsInstance.theme());
    }

    layoutManager.setLayout(context.querySelector('.selectLayout').value);
    return Promise.all([
        apiClient.updateUserConfiguration(user.Id, user.Configuration),
        saveLanguages(context, apiClient, user.Id)
    ]);
}

function save(instance, context, userId, userSettings, apiClient, enableSaveConfirmation) {
    loading.show();

    apiClient.getUser(userId).then(user => {
        const previousMetadataLanguage = context.jellyboostLanguages?.MetadataLanguage || null; // JELLYBOOST
        saveUser(context, user, userSettings, apiClient).then(() => {
            loading.hide();
            if (enableSaveConfirmation) {
                toast(globalize.translate('SettingsSaved'));
            }
            // JELLYBOOST: offer the new metadata language for audio and subtitles, then report the save
            offerTrackLanguages(context, user, apiClient, previousMetadataLanguage)
                .catch(err => console.warn('[Jellyboost] track language preferences not saved', err))
                .then(() => Events.trigger(instance, 'saved'));
        }, () => {
            loading.hide();
        });
    });
}

function onSubmit(e) {
    const self = this;
    const apiClient = ServerConnections.getApiClient(self.options.serverId);
    const userId = self.options.userId;
    const userSettings = self.options.userSettings;

    userSettings.setUserInfo(userId, apiClient).then(() => {
        const enableSaveConfirmation = self.options.enableSaveConfirmation;
        save(self, self.options.element, userId, userSettings, apiClient, enableSaveConfirmation);
    });

    // Disable default form submission
    if (e) {
        e.preventDefault();
    }
    return false;
}

function embed(options, self) {
    options.element.innerHTML = globalize.translateHtml(template, 'core');
    options.element.querySelector('form').addEventListener('submit', onSubmit.bind(self));
    if (options.enableSaveButton) {
        options.element.querySelector('.btnSave').classList.remove('hide');
    }
    self.loadData(options.autoFocus);
}

class DisplaySettings {
    constructor(options) {
        this.options = options;
        embed(options, this);
    }

    async loadData(autoFocus) {
        const self = this;
        const context = self.options.element;

        loading.show();

        const userId = self.options.userId;
        const api = ServerConnections.getApi(self.options.serverId);
        const apiClient = ServerConnections.getApiClient(self.options.serverId);
        const userSettings = self.options.userSettings;

        const user = await queryClient.fetchQuery(getUserQuery(api, { userId }));
        await userSettings.setUserInfo(userId, apiClient);

        self.dataLoaded = true;
        loadForm(context, user, userSettings);
        loadLanguages(context, apiClient, userId); // JELLYBOOST: per-user languages
        if (autoFocus) {
            focusManager.autoFocus(context);
        }
    }

    submit() {
        onSubmit.call(this);
    }

    destroy() {
        this.options = null;
    }
}

export default DisplaySettings;
