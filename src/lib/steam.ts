// Header image for a Steam app, resolved in two steps:
// Older games use a static CDN URL, which Steam keeps serving.
// Newer games have a hash in their paths, which is only discoverable through
// Steam's appdetails API, which doesn't permit browser (CORS) requests.
// Those are fetched through a Netlify edge function instead.

const STATIC_HEADER_URL = (id: string) =>
	`https://shared.fastly.steamstatic.com/store_item_assets/steam/apps/${id}/header.jpg`

const EDGE_HEADER_URL = (id: string) => `/api/steam-header?id=${id}`

function loads(url: string): Promise<boolean> {
	return new Promise(resolve => {
		const image = new Image()
		image.onload = () => resolve(true)
		image.onerror = () => resolve(false)
		image.src = url
	})
}

// Resolves with the URL if a header image loads, null if none can be found.
export async function loadHeaderImage(id: string): Promise<string | null> {
	if (!/^\d+$/.test(id)) {
		throw new Error("Missing or invalid app ID")
	}
	const staticUrl = STATIC_HEADER_URL(id)
	if (await loads(staticUrl)) {
		return staticUrl
	}
	const edgeUrl = EDGE_HEADER_URL(id)
	if (await loads(edgeUrl)) {
		return edgeUrl
	}
	return null
}

// Draws the header image onto the canvas at its native size, calling onDraw
// afterwards. The first attempt is CORS-safe so the canvas stays untainted for
// exporting the card later; hosts that reject crossOrigin fall back to a plain
// load.
export function drawHeaderImage(
	canvas: HTMLCanvasElement,
	url: string,
	onDraw?: () => void
): () => void {
	let cancelled = false
	let currentImage: HTMLImageElement | undefined

	function draw(image: HTMLImageElement) {
		if (cancelled) {
			return
		}
		canvas.width = image.naturalWidth
		canvas.height = image.naturalHeight
		canvas.getContext("2d")?.drawImage(image, 0, 0)
		onDraw?.()
	}

	function load(useCrossOrigin: boolean) {
		if (cancelled) {
			return
		}
		const image = new Image()
		currentImage = image
		if (useCrossOrigin) {
			image.crossOrigin = "anonymous"
		}
		image.onload = () => draw(image)
		image.onerror = () => {
			if (useCrossOrigin) {
				load(false)
			} else if (!cancelled) {
				console.error("Failed to load header image")
			}
		}
		image.src = url
	}
	load(true)
	return () => {
		cancelled = true
		if (currentImage) {
			currentImage.onload = null
			currentImage.onerror = null
			currentImage.src = ""
		}
	}
}
