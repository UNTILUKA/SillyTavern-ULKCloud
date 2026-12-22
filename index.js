/**
 * ULK Cloud provider for SillyTavern.
 *
 * Adds "ULK Cloud" to the Chat Completion source list, in the "Custom Providers" group.
 * Under the hood it is a Custom (OpenAI-compatible) connection to https://api.ulkcloud.com/v1 with these changes:
 * - Top K, Min P and Repetition Penalty are shown and sent. The Custom source has no sliders for them.
 * - Settings that ULK Cloud rejects are hidden, and their fields are not sent, so they cannot cause a 400 error.
 * - Images are removed from the prompt, because ULK Cloud accepts text only.
 *
 * The extension never connects on its own and never stores or reads a key: the user picks the provider,
 * chooses a key and clicks Connect. It is based on the SillyTavern provider extension example
 * (https://github.com/SillyTavern/Extension-ProviderExample).
 */

/** @typedef {import('../../../custom-providers.js').CustomProviderDefaults} CustomProviderDefaults */
/** @typedef {import('../../../custom-providers.js').ModelSetup} ModelSetup */
/** @typedef {import('../../../custom-providers.js').AuthPolicy} AuthPolicy */
/** @typedef {import('../../../custom-providers.js').CustomProviderControls} CustomProviderControls */
/** @typedef {import('../../../custom-providers.js').Registration} Registration */

// Saved connections refer to this id. Do not change it.
const PROVIDER_ID = 'ulk-cloud';
const PROVIDER_LABEL = 'ULK Cloud';

/** @type {CustomProviderDefaults} */
const CONNECTION = {
    custom_url: 'https://api.ulkcloud.com/v1',
    custom_model: 'ulk-3-abliterated',
    // ULK Cloud rejects parameters it does not support, instead of ignoring them. SillyTavern sends these four
    // only when a setting is turned on: "Request token probabilities" (logprobs, top_logprobs), a Logit Bias
    // preset with entries (logit_bias), and "Multiple swipes per generation" above 1 (n).
    custom_exclude_body: '- logprobs\n- top_logprobs\n- logit_bias\n- n',
};

/** @type {ModelSetup} */
const MODELS = {
    // The list comes from https://api.ulkcloud.com/v1/models after connecting.
    mode: 'discover',
    suggestions: [
        { id: 'ulk-3-abliterated', label: 'ULK 3 Abliterated' },
    ],
};

/** @type {AuthPolicy} */
const AUTH = { mode: 'bearer', required: true };

const LINKS = {
    documentationUrl: 'https://ulkcloud.com/guides/sillytavern',
    supportUrl: 'https://ulkcloud.com/contact',
    note: 'Create an API key at console.ulkcloud.com. It starts with sk-ulk-.',
};

/** @type {CustomProviderControls} */
const CONTROLS = {
    // Sent by adjustRequest() below. ULK Cloud passes them to the models that use them and drops them for the others.
    show: ['top_k', 'min_p', 'repetition_penalty'],
    // Rejected by ULK Cloud (n above 1, logit_bias, images), or never sent to the model (top_a, reasoning_effort,
    // verbosity, web_search). The fields are also excluded above or removed in adjustRequest().
    hide: [
        'top_a', 'n', 'logit_bias', 'reasoning_effort', 'verbosity', 'web_search',
        'inline_media', 'inline_image_quality', 'request_images',
    ],
};

// Each sampler with the value that turns it off. A value equal to it is not sent.
const SAMPLERS = [
    { field: 'top_k', setting: 'top_k_openai', off: 0 },
    { field: 'min_p', setting: 'min_p_openai', off: 0 },
    { field: 'repetition_penalty', setting: 'repetition_penalty_openai', off: 1 },
];

const LOG_PREFIX = `[Provider: ${PROVIDER_LABEL}]`;
/** @type {Registration|null} */
let registration = null;

/** Runs on "activate" and "enable". Both can fire, so registering twice must be harmless. */
export function onActivate() {
    if (registration) {
        return;
    }

    const { customProviders, eventSource, eventTypes } = SillyTavern.getContext();
    if (!customProviders || customProviders.apiVersion !== 1) {
        console.warn(`${LOG_PREFIX} This SillyTavern version does not support Custom providers (API version 1). Update to 1.20.0 or newer.`);
        return;
    }

    try {
        registration = customProviders.register(PROVIDER_ID, {
            label: PROVIDER_LABEL,
            defaults: CONNECTION,
            models: MODELS,
            auth: AUTH,
            controls: CONTROLS,
            ...LINKS,
        });
    } catch (error) {
        console.error(`${LOG_PREFIX} Could not register the provider:`, error);
        return;
    }

    eventSource.on(eventTypes.CHAT_COMPLETION_SETTINGS_READY, onRequestReady);
}

/** Runs on "disable", "delete" and "clean". Connections the user saved keep working without the extension. */
export function onDisable() {
    if (!registration) {
        return;
    }

    const { eventSource, eventTypes } = SillyTavern.getContext();
    eventSource.removeListener(eventTypes.CHAT_COMPLETION_SETTINGS_READY, onRequestReady);
    registration.unregister();
    registration = null;
}

/**
 * @param {object} request The request SillyTavern built
 * @param {{customProviderId: string|null}} [context] Says which provider the request was built for
 */
function onRequestReady(request, context) {
    // Compare with the request's own provider, not with what is selected now:
    // the user can switch providers while a request is still being prepared.
    if (registration && context?.customProviderId === registration.id) {
        adjustRequest(request, SillyTavern.getContext().chatCompletionSettings);
    }
}

/**
 * @param {object} request The Chat Completion request SillyTavern built
 * @param {object} settings SillyTavern's Chat Completion settings
 */
function adjustRequest(request, settings) {
    for (const { field, setting, off } of SAMPLERS) {
        const value = Number(settings[setting]);
        // A line the user wrote in Include Body Parameters wins, and a second line with the same name would
        // make that YAML invalid.
        if (!Number.isFinite(value) || value === off || definesField(request.custom_include_body, field)) {
            continue;
        }
        addBodyParameter(request, field, value);
    }

    if (Array.isArray(request.messages)) {
        request.messages = request.messages.map(textOnly);
    }
}

/** Whether a YAML body already sets the field at its top level. */
function definesField(yaml, field) {
    return typeof yaml === 'string' && new RegExp(`^${field}\\s*:`, 'm').test(yaml);
}

/**
 * Adds one field to the request's "Additional Parameters" body for this request only.
 * The user's own Additional Parameters are kept and are not changed permanently.
 */
function addBodyParameter(request, name, value) {
    const line = `${name}: ${JSON.stringify(value)}`;
    request.custom_include_body = [request.custom_include_body, line].filter(Boolean).join('\n');
}

/** Keeps only the text parts of a message. ULK Cloud rejects images, audio and video in messages. */
function textOnly(message) {
    if (!Array.isArray(message?.content)) {
        return message;
    }
    const content = message.content.filter(part => part?.type === 'text');
    return { ...message, content: content.length > 0 ? content : '' };
}
