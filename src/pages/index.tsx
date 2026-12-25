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
	const canvasRef = React.useRef<HTMLCanvasElement>(null)

	// Draw the header onto the canvas once it resolves
	React.useEffect(() => {
		if (gameInfo.image && canvasRef.current) {
			drawHeaderImage(canvasRef.current, gameInfo.image)
		}
	}, [gameInfo.image])

	// Probe Steam for a header image once an app ID is known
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
		return () => {
			cancelled = true
		}
	}, [gameInfo.appId])

	// Debounced so typing a link doesn't fire a lookup per keystroke
	React.useEffect(() => {
		const appId = gameInfo.appId
		if (!appId) {
			return
		}
		let cancelled = false
		const timer = setTimeout(() => {
			getGameDeals(appId)
				.then(deals => {
					if (!cancelled) {
						setStoreDeals(deals)
					}
				})
				.catch(() => {})
		}, 500)
		return () => {
			clearTimeout(timer)
			cancelled = true
		}
	}, [gameInfo.appId])

	function handleSubmit(event: React.FormEvent) {
		 event.preventDefault();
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
				setGameInfo({
					appId: id,
					storeLink: storeLink,
					storeName: "Steam"
				});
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
					<label htmlFor="storeLink">Store Link</label>
					<input type="text" id="storeLink" onChange={parseStoreLink} />
				</form>
				{gameInfo.invalid ? <p>Invalid store link (Currently this only works with Steam)</p> : ""}
			{gameInfo.imageMissing ? <p>Couldn't load a header image for this game</p> : ""}
				{gameInfo.image ? <canvas ref={canvasRef} width={460} height={215} /> : ""}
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
