import { describe, expect, it } from "vitest";
import { seedState } from "./seed";
import { clearState, DEMO_STORAGE_KEY, loadState, type StorageAccess, saveState } from "./store";

function memoryStorage(): { access: StorageAccess; map: Map<string, string> } {
	const map = new Map<string, string>();
	return {
		map,
		access: () => ({
			getItem: (key) => map.get(key) ?? null,
			setItem: (key, value) => {
				map.set(key, value);
			},
			removeItem: (key) => {
				map.delete(key);
			},
		}),
	};
}

const broken: StorageAccess = () => {
	throw new Error("SecurityError");
};

describe("demo store", () => {
	it("saves and loads the whole state", () => {
		const { access } = memoryStorage();
		const state = seedState(Date.UTC(2026, 9, 7, 16), "Europe/Madrid");

		saveState(state, access);

		expect(loadState(access)).toEqual(state);
	});

	it("starts empty, and again after clearing", () => {
		const { access, map } = memoryStorage();
		expect(loadState(access)).toBeNull();

		saveState(seedState(0, "Europe/Madrid"), access);
		clearState(access);

		expect(map.has(DEMO_STORAGE_KEY)).toBe(false);
		expect(loadState(access)).toBeNull();
	});

	it("ignores a saved value it cannot read", () => {
		const { access, map } = memoryStorage();
		map.set(DEMO_STORAGE_KEY, "{not json");
		expect(loadState(access)).toBeNull();

		map.set(DEMO_STORAGE_KEY, JSON.stringify({ tasks: "nope" }));
		expect(loadState(access)).toBeNull();
	});

	it("keeps working when the storage itself throws", () => {
		expect(loadState(broken)).toBeNull();
		expect(() => saveState(seedState(0, "Europe/Madrid"), broken)).not.toThrow();
		expect(() => clearState(broken)).not.toThrow();
	});
});
