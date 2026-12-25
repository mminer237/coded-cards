// Resolves a Steam app ID to a buy link for the cheapest current deal across
// all stores, via CheapShark's public deals API (https://apidocs.cheapshark.com)
// – keyless and CORS-open. The deal is linked through their redirect service as
// their terms require, since store product URLs can't be derived from the API.
const API_URL = "https://www.cheapshark.com/api/1.0"
const REDIRECT_URL = (dealId: string) => `https://www.cheapshark.com/redirect?dealID=${dealId}`

export interface StoreLink {
	store: string
	url: string
}

export interface GameDeals {
	title: string
	links: StoreLink[]
}

interface CheapSharkStore {
	storeID: number | string
	storeName: string
}

interface CheapSharkDeal {
	storeID: number | string
	dealID: string
}

interface CheapSharkGame {
	info: { title: string }
	deals: CheapSharkDeal[]
}

// CheapShark titles sometimes carry parenthetical qualifiers ("(Cuties)",
// "(Steam)") that don't belong in the displayed title
const cleanTitle = (title: string) => title.replace(/\s*\([^)]*\)/g, "").trim() || title

let cachedStores: CheapSharkStore[] | undefined

async function getStores(): Promise<CheapSharkStore[]> {
	if (cachedStores) {
		return cachedStores
	}
	const response = await fetch(`${API_URL}/stores`)
	if (!response.ok) {
		throw new Error("Failed to load CheapShark store list")
	}
	const stores: CheapSharkStore[] = await response.json()
	cachedStores = stores
	return stores
}

async function fetchDeals(id: string): Promise<GameDeals | null> {
	const response = await fetch(`${API_URL}/games?steamAppID=${id}`)
	// Unknown apps come back as a 404 with an empty list
	if (!response.ok) {
		return null
	}
	const games: Array<{ gameID: string; external: string; cheapestDealID?: string }> = await response.json()
	const game = games[0]
	if (!game) {
		return null
	}

	const detailResponse = await fetch(`${API_URL}/games?id=${game.gameID}`)
	if (!detailResponse.ok) {
		return null
	}
	const detail: CheapSharkGame = await detailResponse.json()
	const title = cleanTitle(detail.info?.title ?? game.external)
	const stores = await getStores()

	// The cheapest current deal across all stores, labelled with the store it
	// leads to
	const cheapest = game.cheapestDealID
		? detail.deals?.find(deal => deal.dealID === game.cheapestDealID)
		: undefined
	const cheapestStore = cheapest && stores.find(store => Number(store.storeID) === Number(cheapest.storeID))
	if (!cheapest || !cheapestStore) {
		return null
	}
	return { title, links: [{ store: cheapestStore.storeName, url: REDIRECT_URL(cheapest.dealID) }] }
}

// Deals per steam app id; misses are cached with a TTL so games added to
// CheapShark later can appear without a page reload
const results = new Map<string, GameDeals | null>()
const notFoundAt = new Map<string, number>()
const NOT_FOUND_TTL = 60 * 60 * 1000

export async function getGameDeals(id: string): Promise<GameDeals | null> {
	if (!/^\d+$/.test(id)) {
		throw new Error("Missing or invalid app ID")
	}

	if (!results.has(id) && Date.now() - (notFoundAt.get(id) ?? 0) > NOT_FOUND_TTL) {
		try {
			const deals = await fetchDeals(id)
			if (deals) {
				results.set(id, deals)
			} else {
				notFoundAt.set(id, Date.now())
			}
		} catch {
			// Transient API/network failure — leave uncached so the next lookup retries
		}
	}

	return results.get(id) ?? null
}
