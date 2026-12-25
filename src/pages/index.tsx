import React from "react"
import type { PageProps } from "gatsby"
import Layout from "../components/layout"
import Seo from "../components/seo"
import { drawHeaderImage, loadHeaderImage } from "../lib/steam"
import { getGameDeals, type GameDeals } from "../lib/cheapshark"

const IndexPage: React.FC<PageProps> = () => {
	interface GameInfo {
		appId?: string;
		image?: string;
		storeLink?: string;
		storeName?: string;
		invalid?: boolean;
		imageMissing?: boolean;
	}
	const [gameInfo, setGameInfo] = React.useState({} as GameInfo)
	const [storeDeals, setStoreDeals] = React.useState<GameDeals | null>(null)
	const [dealsLoading, setDealsLoading] = React.useState(false)
	const [gameKey, setGameKey] = React.useState("")
	const canvasRef = React.useRef<HTMLCanvasElement>(null)

	// Show animated, flat gift cards while the Steam artwork loads.
	React.useEffect(() => {
		const canvas = canvasRef.current
		if (!gameInfo.appId || gameInfo.image || gameInfo.imageMissing || !canvas) {
			return
		}
		// Image drawing changes the canvas's intrinsic size; restore the preview size.
		canvas.width = 460
		canvas.height = 215
		const context = canvas.getContext("2d")
		if (!context) {
			return
		}
		let frame = 0
		let animationFrame = 0
		const draw = () => {
			const { width, height } = canvas
			context.clearRect(0, 0, width, height)
			context.fillStyle = "#f5f3ee"
			context.fillRect(0, 0, width, height)

			const cards = [
				{ color: "#ff3864", x: -112, y: 4 },
				{ color: "#773cff", x: 0, y: -6 },
				{ color: "#00a9ff", x: 112, y: 4 },
			]
			cards.forEach((card, index) => {
				const bob = Math.sin(frame / 18 + index * 1.5) * 5
				context.save()
				context.translate(width / 2 + card.x, height / 2 + card.y + bob)
				context.rotate(Math.sin(frame / 30 + index) * 0.025)
				context.fillStyle = "rgba(0, 0, 0, 0.13)"
				context.beginPath()
				context.roundRect(-54, -37, 108, 74, 10)
				context.fill()
				context.fillStyle = card.color
				context.beginPath()
				context.roundRect(-57, -41, 108, 74, 10)
				context.fill()
				context.restore()
			})
			frame += 1
			animationFrame = window.requestAnimationFrame(draw)
		}
		draw()
		return () => window.cancelAnimationFrame(animationFrame)
	}, [gameInfo.appId, gameInfo.image])

	// Draw the header onto the canvas once it resolves, then the game key
	React.useEffect(() => {
		if (gameInfo.image && canvasRef.current) {
			const canvas = canvasRef.current
			return drawHeaderImage(canvas, gameInfo.image, () => drawGameKey(canvas, gameKey))
		}
	}, [gameInfo.image, gameKey])

	// Look up the header image and store deals once an app ID is known; both
	// share one cancellation so a newer lookup supersedes the older together
	React.useEffect(() => {
		const appId = gameInfo.appId
		if (!appId) {
			return
		}
		let cancelled = false
		loadHeaderImage(appId)
			.then(url => {
				if (cancelled) {
					return
				}
				if (url) {
					setGameInfo(prev => (prev.appId === appId ? { ...prev, image: url } : prev))
				} else {
					setGameInfo(prev => (prev.appId === appId ? { ...prev, imageMissing: true } : prev))
				}
			})
			.catch(() => {})
		// Debounced so typing a link doesn't fire a lookup per keystroke
		const timer = setTimeout(() => {
			setDealsLoading(true)
			getGameDeals(appId)
				.then(deals => {
					if (!cancelled) {
						setStoreDeals(deals)
					}
				})
				.catch(() => {})
				.finally(() => {
					if (!cancelled) {
						setDealsLoading(false)
					}
				})
		}, 500)
		return () => {
			cancelled = true
			clearTimeout(timer)
			setDealsLoading(false)
		}
	}, [gameInfo.appId])

	function handleSubmit(event: React.FormEvent) {
		 event.preventDefault();
	}

	// Prints the game key on a dark plate along the bottom of the card
	function drawGameKey(canvas: HTMLCanvasElement, key: string) {
		const context = canvas.getContext("2d")
		if (!context || !key) {
			return
		}
		context.fillStyle = "rgba(0, 0, 0, 0.6)"
		context.fillRect(0, canvas.height - 34, canvas.width, 34)
		context.fillStyle = "#f5f3ee"
		context.font = "bold 20px monospace"
		context.textAlign = "center"
		context.textBaseline = "middle"
		context.fillText(key, canvas.width / 2, canvas.height - 17)
	}

	function parseStoreLink(event: React.ChangeEvent<HTMLInputElement>) {
		setStoreDeals(null)
		const storeLink = event.target.value
		switch (storeLink.match(/[^.]+\.com/)?.[0]) {
			case "steampowered.com":
				const id = storeLink.match(/app\/(\d+)/)?.[1]
				if (!id) {
					setGameInfo({invalid: true});
					break
				}
				setGameInfo(prev => prev.appId === id
					? { ...prev, storeLink, storeName: "Steam", invalid: false }
					: { appId: id, storeLink, storeName: "Steam" })
				break
			case "gog.com":
				// Invalid due to GOG's blocking of CORS
			case null:
				setGameInfo({invalid: true});
				break
		}
	}
  
	return (
		<Layout>
			<main>
				<h2>
					Make a card, any card! 🃏
				</h2>
				<p>
					Something something, games, cards, presents, presentable
				</p>
				<form onSubmit={handleSubmit}>
					<div>
						<label htmlFor="storeLink">Store Link: </label>
						<input type="text" id="storeLink" placeholder="https://store.steampowered.com/app/…" onChange={parseStoreLink} />
					</div>
					<div>
						<label htmlFor="gameKey">Game Key: </label>
						<input type="text" id="gameKey" placeholder="XXXXX-XXXXX-XXXXX" onChange={event => setGameKey(event.target.value)} />
					</div>
				</form>
				{gameInfo.invalid ? <p>Invalid store link (Currently this only works with Steam)</p> : ""}
			{gameInfo.imageMissing ? <p>Couldn't load a header image for this game</p> : ""}
				{gameInfo.appId && !gameInfo.imageMissing ? <canvas ref={canvasRef} width={460} height={215} aria-label={gameInfo.image ? "Game artwork" : "Loading gift cards"} /> : ""}
				{dealsLoading ? <p>Store links loading…</p> : ""}
				{storeDeals ? (
					<p>
						Buy {storeDeals.title} on{" "}
						{storeDeals.links.map((link, index) => (
							<React.Fragment key={link.store}>
								{index > 0 ? " or " : ""}
								<a href={link.url} target="_blank" rel="noopener noreferrer">
									{link.store}
								</a>
							</React.Fragment>
						))}
					</p>
				) : ""}
			</main>
		</Layout>
	)
}

export default IndexPage

export const Head = () => <Seo />
