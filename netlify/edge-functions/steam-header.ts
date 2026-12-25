// New Steam games use hashed paths only discoverable through Steam's
// appdetails API, which doesn't permit browser (CORS) requests, so this is a
// header image proxy via Netlify Edge Function.

const APPDETAILS_URL = (id: string) =>
	`https://store.steampowered.com/api/appdetails?appids=${id}`

export default async function steamHeader(request: Request): Promise<Response> {
	const id = new URL(request.url).searchParams.get("id") ?? ""
	if (!/^\d+$/.test(id)) {
		return new Response("Missing or invalid app ID", { status: 400 })
	}

	const details = await fetch(APPDETAILS_URL(id)).then((response: Response) => response.json()).catch(() => null)
	const headerUrl: string | undefined = details?.[id]?.data?.header_image
	if (!headerUrl) {
		return new Response(`No header image found for app ${id}`, { status: 404 })
	}

	const image = await fetch(headerUrl).then((response: Response) => response.arrayBuffer()).catch(() => null)
	if (!image) {
		return new Response("Failed to fetch header image", { status: 502 })
	}

	return new Response(image, {
		headers: {
			"Content-Type": "image/jpeg",
			"Cache-Control": "public, max-age=86400"
		}
	})
}

export const config = { path: "/api/steam-header" }
