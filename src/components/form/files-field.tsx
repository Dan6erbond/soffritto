import { FilePlus2, X } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { FileThumbnail } from "#/components/file-thumbnail";
import { IconTooltip } from "#/components/icon-tooltip";
import { Button } from "#/components/ui/button";
import {
	FileUpload,
	FileUploadDropzone,
	FileUploadTrigger,
} from "#/components/ui/file-upload";
import { useFileUpload } from "#/hooks/use-file-upload";
import { formatNumber } from "#/lib/format-number";
import { generateId } from "#/lib/id";
import {
	type FilesInput,
	fileTypeSchema,
	isPhotoType,
	MAX_FILE_BYTES,
	MAX_ORIGINAL_PHOTO_BYTES,
} from "#/lib/schemas/file";
import { m } from "#/paraglide/messages";
import { useFieldContext } from "./form-context";
import { FormField, type FormFieldProps } from "./form-field";

const types: readonly string[] = fileTypeSchema.options;

/** Photos and PDFs, uploaded as soon as they're picked, for a field whose schema is `filesInput`. */
export function FilesField(props: FormFieldProps) {
	const field = useFieldContext<FilesInput | undefined>();
	const upload = useFileUpload();
	const [progress, setProgress] = useState<Record<string, number>>({});
	const files = field.state.value ?? [];

	/** Changes what is in the list by now, because several files can upload at once. */
	const change = (next: (files: FilesInput) => FilesInput) =>
		field.handleChange((files) => next(files ?? []));
	const remove = (key: string) =>
		change((files) => files.filter((file) => file.key !== key));

	async function add(picked: File) {
		const { name, type: contentType } = picked;
		const key = generateId();
		change((files) => [...files, { key, name, contentType }]);
		try {
			const storageId = await upload(picked, (percent) =>
				setProgress((all) => ({ ...all, [key]: percent })),
			);
			const url = URL.createObjectURL(picked);
			change((files) =>
				files.map((file) =>
					file.key === key ? { ...file, storageId, url } : file,
				),
			);
		} catch (error) {
			console.error(error);
			toast.error(m.files_failed({ name }));
			remove(key);
		}
	}

	return (
		<FormField {...props}>
			{(control) => (
				<div className="flex flex-col gap-2">
					{files.length > 0 && (
						<ul className="flex flex-col gap-2">
							{files.map((file) => (
								<li
									key={file.key}
									className="flex items-center gap-3 rounded-lg border p-2"
								>
									<FileThumbnail file={file} />
									<span className="min-w-0 flex-1 text-sm wrap-anywhere">
										{file.name}
										{!file.url && (
											<span className="block text-muted-foreground">
												{m.photo_progress_percent({
													percent: formatNumber(
														Math.round(progress[file.key] ?? 0),
													),
												})}
											</span>
										)}
									</span>
									<IconTooltip label={m.files_remove({ name: file.name })}>
										<Button
											variant="ghost"
											size="icon"
											onClick={() => remove(file.key)}
										>
											<X />
										</Button>
									</IconTooltip>
								</li>
							))}
						</ul>
					)}
					<FileUpload
						multiple
						aria-label={props.label}
						accept={types.join()}
						onFileValidate={({ name, type, size }) => {
							if (!types.includes(type)) return m.files_wrong_type();
							const limit = isPhotoType(type)
								? MAX_ORIGINAL_PHOTO_BYTES
								: MAX_FILE_BYTES;
							return size > limit ? m.files_too_large({ name }) : null;
						}}
						onFileReject={(_, message) => toast.error(message)}
						onUpload={async (picked) => {
							await Promise.all(picked.map(add));
						}}
					>
						<FileUploadDropzone
							{...control}
							// The button in it is what the keyboard reaches.
							tabIndex={-1}
							className="min-h-24 cursor-pointer gap-2 p-3"
						>
							<p className="hidden text-sm text-muted-foreground pointer-fine:block">
								{m.files_drop()}
							</p>
							<FileUploadTrigger
								render={<Button variant="outline" size="sm" />}
							>
								<FilePlus2 />
								{m.files_add()}
							</FileUploadTrigger>
						</FileUploadDropzone>
					</FileUpload>
				</div>
			)}
		</FormField>
	);
}
