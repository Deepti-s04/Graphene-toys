// Preloaded (node --require) for the shipping tests, BEFORE any app code reads its settings, so
// they can never use the real Delhivery token or server from .env.local. The tests also replace `fetch`.
process.env.DELHIVERY_API_TOKEN = "test-token-not-real";
process.env.DELHIVERY_BASE_URL = "https://delhivery.test";
process.env.DELHIVERY_DRY_RUN = "false";
process.env.DELHIVERY_PICKUP_LOCATION_NAME = "Test Warehouse";
process.env.DELHIVERY_AUTO_CREATE = "true";
