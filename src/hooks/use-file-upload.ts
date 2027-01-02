import { useConvexMutation } from "@convex-dev/react-query";
import { z } from "zod";
import { isPhotoType, uploadedPhotoSchema } from "#/lib/schemas/file";
import { sendFile, shrinkPhoto } from "#/lib/upload-file";
import { api } from "#convex/api";
import { useWorkspace } from "./use-workspace";

const answerSchema = z.object({ storageId: uploadedPhotoSchema });

/** Uploads a file, photos smaller than they were, and returns what a record is saved with. */
export function useFileUpload() {
	const { _id: workspaceId } = useWorkspace();
	const createUploadUrl = useConvexMutation(api.files.createUploadUrl);
	return async (file: File, onProgress: (percent: number) => void) => {
		const sent = isPhotoType(file.type) ? await shrinkPhoto(file) : file;
		const url = await createUploadUrl({ workspaceId });
		return answerSchema.parse(await sendFile(url, sent, onProgress)).storageId;
	};
}
