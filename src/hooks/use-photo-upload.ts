import { useConvexMutation } from "@convex-dev/react-query";
import { z } from "zod";
import { PDF, uploadedPhotoSchema } from "#/lib/schemas/file";
import { sendFile, shrinkPhoto } from "#/lib/upload-photo";
import { api } from "#convex/api";
import { useWorkspace } from "./use-workspace";

const answerSchema = z.object({ storageId: uploadedPhotoSchema });

/** Uploads a file, a photo smaller than it was, and returns what a record is saved with. */
export function useFileUpload() {
	const { _id: workspaceId } = useWorkspace();
	const createUploadUrl = useConvexMutation(api.files.createUploadUrl);
	return async (file: File, onProgress: (percent: number) => void) => {
		const small = file.type === PDF ? file : await shrinkPhoto(file);
		const url = await createUploadUrl({ workspaceId });
		return answerSchema.parse(await sendFile(url, small, onProgress)).storageId;
	};
}
