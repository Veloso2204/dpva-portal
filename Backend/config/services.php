<?php

return [
    'postmark' => [
        'token' => env('POSTMARK_TOKEN'),
    ],
    'ses' => [
        'key' => env('AWS_ACCESS_KEY_ID'),
        'secret' => env('AWS_SECRET_ACCESS_KEY'),
        'region' => env('AWS_DEFAULT_REGION', 'us-east-1'),
    ],

    'forense' => [
        'url' => env('FORENSE_API_URL'),
        'frontend' => env('FORENSE_FRONTEND_URL'),
        'secret' => env('SSO_SHARED_SECRET'),
    ],
];
