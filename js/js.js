// JavaScript Document

const FIREBASE_CONFIG = {
	apiKey: 'AIzaSyA2-ayEyHGuTXEAIccdlTypQFFu77bibHo',
	authDomain: 'game-square-86f98.firebaseapp.com',
	projectId: 'game-square-86f98',
	storageBucket: 'game-square-86f98.firebasestorage.app',
	messagingSenderId: '209803664374',
	appId: '1:209803664374:web:9ac37c06619c7127e705d7'
}

const SDK = 'https://www.gstatic.com/firebasejs/10.14.1/'
const room = decodeURIComponent(location.pathname.split('/').pop()).replace(/\.html?$/i, '') || 'chat'
const configured = !FIREBASE_CONFIG.apiKey.startsWith('PASTE')

let userName = ''
try { userName = localStorage.getItem('chatName') || '' } catch (e) {}

function getName() {
	if (!userName) {
		const entered = (prompt('Pick a username for chat:') || '').trim()
		if (entered) {
			userName = entered
			try { localStorage.setItem('chatName', entered) } catch (e) {}
		} else {
			return 'Guest'
		}
	}
	return userName
}

function findYouTubeId(text) {
	const m = text.match(/(?:https?:\/\/)?(?:www\.|m\.)?(?:youtube\.com\/(?:watch\?(?:\S*?&)?v=|shorts\/|embed\/|live\/)|youtu\.be\/)([A-Za-z0-9_-]{11})/i)
	return m ? m[1] : null
}

let firebaseReady = null
function connectFirebase() {
	if (!firebaseReady) {
		firebaseReady = Promise.all([
			import(SDK + 'firebase-app.js'),
			import(SDK + 'firebase-firestore.js')
		]).then(([appSdk, fb]) => {
			const app = appSdk.initializeApp(FIREBASE_CONFIG)
			return { fb: fb, db: fb.getFirestore(app) }
		})
	}
	return firebaseReady
}

const message = document.querySelector('.message-input')
const msgBody = document.querySelector('.message-body')
const sendButton = document.querySelector('.send-button')

if (message && msgBody && sendButton) {

	const SHOWN = 100
	const shownIds = new Set()
	let fb = null
	let messagesRef = null

	function addMessageToPage(name, text) {
		const el = document.createElement('div')

		const who = document.createElement('strong')
		who.textContent = name
		el.appendChild(who)
		el.appendChild(document.createElement('br'))

		const body = document.createElement('span')
		body.textContent = text
		el.appendChild(body)

		msgBody.appendChild(el)
		msgBody.scrollTop = msgBody.scrollHeight
	}

	function showNotice(text) {
		const el = document.createElement('div')
		el.textContent = text
		msgBody.appendChild(el)
	}

	async function sendMessage() {
		const text = message.value.trim()

		if (!text) {
			alert('You can\'t send empty message')
			return
		}
		if (/youtube\.com|youtu\.be/i.test(text)) {
			alert('Videos can only be posted in the Videos tab.')
			return
		}
		if (!messagesRef) {
			alert('Chat is still connecting. Try again in a moment.')
			return
		}

		const name = getName()
		message.value = ''
		message.focus()

		try {
			await fb.addDoc(messagesRef, {
				name: name,
				text: text,
				createdAt: fb.serverTimestamp()
			})
		} catch (err) {
			console.error(err)
			message.value = text
			alert('Your message could not be sent. Check your connection and try again.')
		}
	}

	sendButton.addEventListener('click', sendMessage)

	message.addEventListener('keydown', (e) => {
		if (e.key === 'Enter') {
			e.preventDefault()
			sendMessage()
		}
	})

	async function startChat() {
		if (!configured) {
			showNotice('Chat is not set up yet: add your Firebase config at the top of js/js.js.')
			return
		}

		try {
			const conn = await connectFirebase()
			fb = conn.fb
			messagesRef = fb.collection(conn.db, 'rooms', room, 'messages')

			const q = fb.query(messagesRef, fb.orderBy('createdAt', 'asc'), fb.limitToLast(SHOWN))

			fb.onSnapshot(q, (snapshot) => {
				snapshot.docChanges().forEach((change) => {
					if (change.type !== 'added' || shownIds.has(change.doc.id)) return
					shownIds.add(change.doc.id)
					const data = change.doc.data()
					addMessageToPage(String(data.name || 'Guest'), String(data.text || ''))
				})
			}, (err) => {
				console.error(err)
				showNotice('Could not load messages. Check your Firebase setup and rules.')
			})
		} catch (err) {
			console.error(err)
			showNotice('Could not connect to chat.')
		}
	}

	startChat()

}

const videoGrid = document.querySelector('.card-grid')

if (videoGrid && /^V-/i.test(room)) {

	const SHOWN_VIDEOS = 50
	const shownVideoIds = new Set()
	let vfb = null
	let videosRef = null

	const form = document.createElement('div')
	form.style.cssText = 'display:flex;flex-wrap:wrap;gap:10px;align-items:center;width:100%;margin-top:25px;padding:10px;border-radius:15px;background:blue;border-top:1px solid white;'

	const linkInput = document.createElement('input')
	linkInput.type = 'text'
	linkInput.placeholder = 'Paste a YouTube link'
	linkInput.style.cssText = 'flex:2 1 220px;min-width:0;padding:10px 15px;font-size:16px;border-radius:8px;outline:none;border:1px solid white;'

	const descInput = document.createElement('input')
	descInput.type = 'text'
	descInput.placeholder = 'Description (optional)'
	descInput.style.cssText = 'flex:1 1 160px;min-width:0;padding:10px 15px;font-size:16px;border-radius:8px;outline:none;border:1px solid white;'

	const postButton = document.createElement('button')
	postButton.type = 'button'
	postButton.textContent = 'Post Video'
	postButton.style.cssText = 'padding:10px 15px;background:blue;border:1px solid white;border-radius:20px;cursor:pointer;color:white;font-size:16px;'

	form.appendChild(linkInput)
	form.appendChild(descInput)
	form.appendChild(postButton)
	videoGrid.parentNode.insertBefore(form, videoGrid.nextSibling)

	async function fetchYouTubeTitle(id) {
		const watchUrl = 'https://www.youtube.com/watch?v=' + id
		const sources = [
			'https://www.youtube.com/oembed?format=json&url=' + encodeURIComponent(watchUrl),
			'https://noembed.com/embed?url=' + encodeURIComponent(watchUrl)
		]

		for (const source of sources) {
			try {
				const controller = new AbortController()
				const timer = setTimeout(() => controller.abort(), 5000)
				const res = await fetch(source, { signal: controller.signal })
				clearTimeout(timer)
				if (!res.ok) continue
				const data = await res.json()
				const found = String(data.title || '').trim()
				if (found) return found
			} catch (err) {}
		}
		return ''
	}

	function addVideoCard(video) {
		const id = String(video.videoId || '')
		if (!/^[A-Za-z0-9_-]{11}$/.test(id)) return

		const title = String(video.title || 'YouTube video')
		const watchUrl = 'https://www.youtube.com/watch?v=' + id

		const container = document.createElement('div')
		container.className = 'card-container'

		const card = document.createElement('div')
		card.className = 'card'

		const imageWrap = document.createElement('div')
		imageWrap.className = 'card-image-wrapper'

		const thumbLink = document.createElement('a')
		thumbLink.href = watchUrl
		thumbLink.target = '_blank'
		thumbLink.rel = 'noopener noreferrer'
		thumbLink.style.cssText = 'display:block;height:100%;'

		const img = document.createElement('img')
		img.src = 'https://img.youtube.com/vi/' + id + '/hqdefault.jpg'
		img.alt = title
		thumbLink.appendChild(img)
		imageWrap.appendChild(thumbLink)

		const content = document.createElement('div')
		content.className = 'card-content'

		const heading = document.createElement('h3')
		const titleLink = document.createElement('a')
		titleLink.href = watchUrl
		titleLink.target = '_blank'
		titleLink.rel = 'noopener noreferrer'
		titleLink.textContent = title
		heading.appendChild(titleLink)

		content.appendChild(heading)

		const description = String(video.description || '').trim()
		if (description) {
			const desc = document.createElement('p')
			desc.textContent = description
			content.appendChild(desc)
		}

		const by = document.createElement('p')
		by.style.fontSize = '0.85em'
		by.textContent = 'Posted by ' + String(video.name || 'Guest')
		content.appendChild(by)
		card.appendChild(imageWrap)
		card.appendChild(content)
		container.appendChild(card)
		videoGrid.appendChild(container)
	}

	async function postVideo() {
		const id = findYouTubeId(linkInput.value.trim())

		if (!id) {
			alert('Please paste a valid YouTube link.')
			return
		}
		if (!videosRef) {
			alert('Videos are still connecting. Try again in a moment.')
			return
		}

		const name = getName()
		postButton.disabled = true
		postButton.textContent = 'Posting...'

		try {
			const title = (await fetchYouTubeTitle(id)) || 'YouTube video'

			const data = {
				videoId: id,
				title: title,
				name: name,
				createdAt: vfb.serverTimestamp()
			}
			const description = descInput.value.trim()
			if (description) data.description = description

			await vfb.addDoc(videosRef, data)
			linkInput.value = ''
			descInput.value = ''
		} catch (err) {
			console.error(err)
			alert('Your video could not be posted. Check your connection and try again.')
		}

		postButton.disabled = false
		postButton.textContent = 'Post Video'
	}

	postButton.addEventListener('click', postVideo)

	linkInput.addEventListener('keydown', (e) => {
		if (e.key === 'Enter') {
			e.preventDefault()
			postVideo()
		}
	})

	async function startVideos() {
		if (!configured) return

		try {
			const conn = await connectFirebase()
			vfb = conn.fb
			videosRef = vfb.collection(conn.db, 'rooms', room, 'videos')

			const q = vfb.query(videosRef, vfb.orderBy('createdAt', 'asc'), vfb.limitToLast(SHOWN_VIDEOS))

			vfb.onSnapshot(q, (snapshot) => {
				snapshot.docChanges().forEach((change) => {
					if (change.type !== 'added' || shownVideoIds.has(change.doc.id)) return
					shownVideoIds.add(change.doc.id)
					addVideoCard(change.doc.data())
				})
			}, (err) => {
				console.error(err)
			})
		} catch (err) {
			console.error(err)
		}
	}

	startVideos()

}
