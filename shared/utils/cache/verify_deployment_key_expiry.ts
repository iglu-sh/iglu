import type { deployment_key } from "../../types/schema";

/**
 * @description Checks wether or not a deployment key is still valid
 * @param {deployment_key} deployment_key The deployment key
 * @returns {boolean} True if deployment_key is valid, false if it isn't
 * */
export default function verify_deployment_key_expiry(deployment_key: deployment_key): boolean {
    if (deployment_key.expires_at === -1) {
        return true;
    }

    // Else we need to check if the given expiry date is before the current date
    if (deployment_key.expires_at < Date.now()) {
        return false;
    }

    return true;
}
