
"""Central capability registry for Cutavero platforms."""

PLATFORM_CAPABILITIES = {
    "youtube": {
        "metadata": "not_configured",
        "download": "not_configured",
        "method": "official_api_or_authorized_access",
    },
    "twitch": {
        "metadata": "not_configured",
        "download": "not_configured",
        "method": "twitch_api_and_authorization",
    },
    "tiktok": {
        "metadata": "not_configured",
        "download": "not_configured",
        "method": "official_api_and_owner_authorization",
    },
    "instagram": {
        "metadata": "not_configured",
        "download": "not_configured",
        "method": "official_api_and_owner_authorization",
    },
    "kick": {
        "metadata": "not_configured",
        "download": "not_configured",
        "method": "authorized_access",
    },
    "reddit": {
        "metadata": "not_configured",
        "download": "not_configured",
        "method": "reddit_data_api_and_permitted_media",
    },
    "facebook": {
        "metadata": "not_configured",
        "download": "not_configured",
        "method": "meta_graph_api_and_owner_authorization",
    },
    "x": {
        "metadata": "not_configured",
        "download": "not_configured",
        "method": "official_api_and_authorized_access",
    },
    "dailymotion": {
        "metadata": "not_configured",
        "download": "not_configured",
        "method": "dailymotion_api_and_permissions",
    },
    "rumble": {
        "metadata": "not_configured",
        "download": "not_configured",
        "method": "authorized_access",
    },
}
