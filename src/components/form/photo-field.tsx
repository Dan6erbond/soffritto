import { Camera, ImagePlus, Trash2 } from "lucide-react";
import { useRef, useState } from "react";
import { toast } from "sonner";
import { Button } from "#/components/ui/button";
import {
	FileUpload,
	FileUploadDropzone,
	FileUploadItem,
	FileUploadItemPreview,
	FileUploadItemProgress,
	FileUploadList,
	FileUploadTrigger,
} from "#/components/ui/file-upload";
import { usePhotoUpload } from "#/hooks/use-photo-upload";
import { type PhotoInput, photoTypeSchema } from "#/lib/schemas/file";
import { m } from "#/paraglide/messages";
import { useFieldContext } from "./form-context";
import { FormField, type FormFieldProps } from "./form-field";

const types: readonly string[] = photoTypeSchema.options;

/** Larger ones take a phone too long to shrink. */
const MAX_ORIGINAL_BYTES = 30 * 1024 * 1024;

/** A photo, uploaded as soon as it's picked, for a field whose schema is `photoInput`. */
export function PhotoField(props: FormFieldProps) {
	const field = useFieldContext<PhotoInput>();
	const upload = usePhotoUpload();
	const root = useRef<HTMLDivElement>(null);
	const [file, setFile] = useState<File>();
	// What someone picked last, or undefined after a removal. Older uploads are ignored.
	const latest = useRef<File>(undefined);
	const photo = field.state.value;

	const show = (next: File | undefined) => {
		latest.current = next;
		setFile(next);
	};

	async function save(
		picked: File,
		onProgress: (file: File, percent: number) => void,
	) {
		const before = photo?.isUploading ? undefined : photo;
		field.handleChange({ isUploading: true });
		try {
			const storageId = await upload(picked, (percent) =>
				onProgress(picked, percent),
			);
			if (latest.current === picked) field.handleChange({ storageId });
		} catch (error) {
			if (latest.current !== picked) return;
			console.error(error);
			toast.error(m.photo_failed());
			show(undefined);
			field.handleChange(before);
		}
	}

	function takePhoto() {
		const input =
			root.current?.querySelector<HTMLInputElement>("input[type=file]");
		if (!input) return;
		// Opens the camera instead of the gallery, and only this once.
		input.setAttribute("capture", "environment");
		input.click();
		input.removeAttribute("capture");
	}

	return (
		<FormField {...props}>
			{(control) => (
				<FileUpload
					ref={root}
					aria-label={m.photo_choose()}
					accept={types.join()}
					value={file ? [file] : []}
					onValueChange={(files) => show(files.at(-1))}
					onFileValidate={({ type, size }) => {
						if (!types.includes(type)) return m.photo_wrong_type();
						return size > MAX_ORIGINAL_BYTES ? m.photo_too_large() : null;
					}}
					onFileReject={(_, message) => toast.error(message)}
					onUpload={async (files, { onProgress, onSuccess }) => {
						const picked = files.at(-1);
						if (!picked) return;
						await save(picked, onProgress);
						onSuccess(picked);
					}}
				>
					<FileUploadDropzone
						{...control}
						// The button below is what the keyboard reaches.
						tabIndex={-1}
						className="min-h-32 cursor-pointer overflow-hidden p-2"
					>
						{file && !photo?.url ? (
							<FileUploadList className="w-full">
								<FileUploadItem
									value={file}
									className="flex-col border-0 p-0"
									aria-label={file.name}
									aria-labelledby={undefined}
								>
									<FileUploadItemPreview className="h-40 w-full border-0" />
									<FileUploadItemProgress
										aria-label={m.photo_progress()}
										aria-labelledby={undefined}
									/>
								</FileUploadItem>
							</FileUploadList>
						) : photo?.url ? (
							<img
								src={photo.url}
								alt={m.photo_current()}
								className="h-40 w-full rounded object-cover"
							/>
						) : (
							<>
								<ImagePlus className="size-6 text-muted-foreground" />
								<p className="text-sm text-muted-foreground">
									{m.photo_drop()}
								</p>
							</>
						)}
					</FileUploadDropzone>
					<div className="flex flex-wrap gap-2">
						<FileUploadTrigger render={<Button variant="outline" size="sm" />}>
							<ImagePlus />
							{photo ? m.photo_replace() : m.photo_choose()}
						</FileUploadTrigger>
						<Button
							variant="outline"
							size="sm"
							className="hidden pointer-coarse:inline-flex"
							onClick={takePhoto}
						>
							<Camera />
							{m.photo_take()}
						</Button>
						{photo && (
							<Button
								variant="outline"
								size="sm"
								onClick={() => {
									show(undefined);
									field.handleChange(undefined);
								}}
							>
								<Trash2 />
								{m.photo_remove()}
							</Button>
						)}
					</div>
				</FileUpload>
			)}
		</FormField>
	);
}
