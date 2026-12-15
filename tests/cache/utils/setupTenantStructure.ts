import { Signing_Keys } from "@iglu-sh/shared/db";
import { Api_keys } from "@iglu-sh/shared/db/DAO/api_key";
import { Api_keys_tenants_link } from "@iglu-sh/shared/db/DAO/api_key_tenant_link";
import { Tenants } from "@iglu-sh/shared/db/DAO/tenants";
import { hashApiKey } from "@iglu-sh/shared/utils/crypto/api_key_generation";
import type { api_key, signing_key, tenant } from "../../../shared/types/schema";
export async function setupTenantStructure(): Promise<{
    tenant_to_use: tenant;
    api_key: api_key;
    signing_key: signing_key;
    auth_token: string;
}> {
    const tenant_to_use = await new Tenants().insert({
        id: "n/a",
        github_username: "test_user",
        name: Bun.randomUUIDv7(),
        permission: "Read",
        is_public: true,
        preferred_compression_method: "XZ",
        uri: "http://test.example.com/agent_test",
        priority: 1,
        ttl: 1,
        managed_by: "other",
        signing_method: "client",
    });

    const auth_token = Bun.randomUUIDv7();

    const api_key = await new Api_keys().insert({
        id: "n/a",
        hash: hashApiKey(auth_token),
        name: "Test hash key",
        managed_by: "other",
    });

    const signing_key = await new Signing_Keys().insert({
        id: "n/a",
        api_keys_id: api_key,
        key: Bun.randomUUIDv7(),
        name: "Key for multipart-nar testing",
        managed_by: "other",
    });

    await new Api_keys_tenants_link().insert({
        id: "n/a",
        api_keys_id: api_key,
        tenants_id: tenant_to_use,
    });
    return {
        tenant_to_use: tenant_to_use,
        api_key: api_key,
        signing_key: signing_key,
        auth_token: auth_token,
    };
}
