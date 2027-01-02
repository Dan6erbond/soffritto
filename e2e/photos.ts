import type { Page } from "@playwright/test";

/** A small picture that the browser draws, so the upload has something real to shrink. */
export const drawPhoto = async (page: Page, name: string) => {
	const base64 = await page.evaluate(() => {
		const canvas = document.createElement("canvas");
		canvas.width = 2400;
		canvas.height = 1200;
		canvas.getContext("2d")?.fillRect(0, 0, 1200, 1200);
		return canvas.toDataURL("image/png").split(",")[1] ?? "";
	});
	return { name, mimeType: "image/png", buffer: Buffer.from(base64, "base64") };
};
