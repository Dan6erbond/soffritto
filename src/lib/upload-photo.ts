import { MAX_PHOTO_BYTES } from "./schemas/file";

/** Enough for a photo across a large screen. */
const MAX_PIXELS = 1600;

/** Makes a photo smaller, and turns it the right way up. */
export async function shrinkPhoto(file: File) {
	// Only loaded when someone uploads.
	const { default: compress } = await import("browser-image-compression");
	return compress(file, {
		maxWidthOrHeight: MAX_PIXELS,
		maxSizeMB: MAX_PHOTO_BYTES / 1024 / 1024,
		// Its worker would load a script from a server of others.
		useWebWorker: false,
	});
}

/** Sends a file to Convex, which answers with its storage id. */
export function sendFile(
	url: string,
	file: File,
	onProgress: (percent: number) => void,
) {
	// `fetch` can't tell how much was sent.
	return new Promise<unknown>((resolve, reject) => {
		const request = new XMLHttpRequest();
		request.open("POST", url);
		request.setRequestHeader("Content-Type", file.type);
		request.responseType = "json";
		request.upload.onprogress = ({ loaded, total }) =>
			onProgress((loaded / total) * 100);
		request.onload = () =>
			request.status === 200
				? resolve(request.response)
				: reject(new Error(`The upload failed with ${request.status}.`));
		request.onerror = () => reject(new Error("The upload failed."));
		request.send(file);
	});
}
