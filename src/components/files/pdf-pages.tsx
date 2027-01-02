import { ZoomIn, ZoomOut } from "lucide-react";
import { Suspense, useRef, useState } from "react";
import { Document, Page, pdfjs } from "react-pdf";
import "react-pdf/dist/Page/AnnotationLayer.css";
import "react-pdf/dist/Page/TextLayer.css";
import { useIntersectionObserver, useResizeObserver } from "usehooks-ts";
import { IconTooltip } from "#/components/icon-tooltip";
import { Button } from "#/components/ui/button";
import { FieldError } from "#/components/ui/field";
import { Spinner } from "#/components/ui/spinner";
import { formatNumber } from "#/lib/format-number";
import { m } from "#/paraglide/messages";

pdfjs.GlobalWorkerOptions.workerSrc = new URL(
	"pdfjs-dist/build/pdf.worker.min.mjs",
	import.meta.url,
).toString();

/** 1 shows a whole page at once. */
const zooms = [1, 1.25, 1.5, 2, 3, 4];
const PADDING = 16;

/** All pages of a PDF below each other, to scroll through and to zoom into. */
export default function PdfPages({ url }: { url: string }) {
	const area = useRef<HTMLDivElement>(null);
	const { width = 0, height = 0 } = useResizeObserver({
		ref: area as React.RefObject<HTMLDivElement>,
	});
	const [zoom, setZoom] = useState(0);
	const [pages, setPages] = useState({ count: 0, ratio: 1 });

	const fitting = Math.min(
		width - 2 * PADDING,
		(height - 2 * PADDING) * pages.ratio,
	);
	const pageWidth = Math.floor(fitting * zooms[zoom]);

	return (
		<>
			<div className="flex items-center justify-center gap-2 border-b p-2">
				<IconTooltip label={m.zoom_out()}>
					<Button
						variant="ghost"
						size="icon-sm"
						disabled={zoom === 0}
						onClick={() => setZoom(zoom - 1)}
					>
						<ZoomOut />
					</Button>
				</IconTooltip>
				<output className="w-14 text-center tabular-nums">
					{formatNumber(zooms[zoom], { style: "percent" })}
				</output>
				<IconTooltip label={m.zoom_in()}>
					<Button
						variant="ghost"
						size="icon-sm"
						disabled={zoom === zooms.length - 1}
						onClick={() => setZoom(zoom + 1)}
					>
						<ZoomIn />
					</Button>
				</IconTooltip>
			</div>
			<div ref={area} className="min-h-0 flex-1 overflow-auto bg-muted">
				{/* As wide as its pages. Centering them in the area itself would cut off the
				    start of a page that is larger, where nobody can scroll to. */}
				<Document
					file={url}
					className="flex w-max min-w-full flex-col items-center gap-4 p-4"
					loading={<Spinner />}
					error={<FieldError>{m.pdf_failed()}</FieldError>}
					onLoadSuccess={async (pdf) => {
						const first = await pdf.getPage(1);
						const { width, height } = first.getViewport({ scale: 1 });
						setPages({ count: pdf.numPages, ratio: width / height });
					}}
				>
					{pageWidth > 0 &&
						Array.from({ length: pages.count }, (_, index) => (
							<PdfPage
								// biome-ignore lint/suspicious/noArrayIndexKey: Pages never move.
								key={index}
								number={index + 1}
								width={pageWidth}
								ratio={pages.ratio}
							/>
						))}
				</Document>
			</div>
		</>
	);
}

/** Draws the page only once it's near, because a cookbook can have hundreds. */
function PdfPage({
	number,
	width,
	ratio,
}: {
	number: number;
	width: number;
	ratio: number;
}) {
	const { ref, isIntersecting } = useIntersectionObserver({
		rootMargin: "100%",
		freezeOnceVisible: true,
	});
	return (
		<section
			ref={ref}
			aria-label={m.pdf_page({ number })}
			className="bg-background shadow-sm"
			style={{ width, minHeight: width / ratio }}
		>
			{isIntersecting && (
				// Of its own, or loading a page would hide all of them and lose the place.
				<Suspense>
					<Page pageNumber={number} width={width} loading={null} />
				</Suspense>
			)}
		</section>
	);
}
