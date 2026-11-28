// JavaScript Document

const FIREBASE_CONFIG = {
	apiKey: 'AIzaSyA2-ayEyHGuTXEAIccdlTypQFFu77bibHo',
	authDomain: 'game-square-86f98.firebaseapp.com',
	projectId: 'game-square-86f98',
	storageBucket: 'game-square-86f98.firebasestorage.app',
	messagingSenderId: '209803664374',
	appId: '1:209803664374:web:9ac37c06619c7127e705d7'
}

const message = document.querySelector('.message-input')
const msgBody = document.querySelector('.message-body')
const sendButton = document.querySelector('.send-button')

if (message && msgBody && sendButton) {
	const room = decodeURIComponent(location.pathname.split('/').pop()).replace(/\.html?$/i, '') || 'chat'

	const SDK = 'https://www.gstatic.com/firebasejs/10.14.1/'

	const SHOWN = 100

	let db = null
	let messagesRef = null
	let fb = null
	const shownIds = new Set()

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

	function addMessageToPage(name, text) {
		const el = document.createElement('div')

		const who = document.createElement('strong')
		who.textContent = name
		el.appendChild(who)
		el.appendChild(document.createElement('br'))

		const body = document.createElement('span')
		body.textContent = text
		el.appendChild(body)

		const videoId = findYouTubeId(text)
		if (videoId) {
			const frame = document.createElement('iframe')
			frame.src = 'https://www.youtube.com/embed/' + videoId
			frame.title = 'YouTube video'
			frame.width = '320'
			frame.height = '180'
			frame.loading = 'lazy'
			frame.referrerPolicy = 'strict-origin-when-cross-origin'
			frame.allow = 'accelerometer; encrypted-media; gyroscope; picture-in-picture; fullscreen'
			frame.allowFullscreen = true
			frame.style.cssText = 'display:block;max-width:100%;border:0;border-radius:12px;margin-top:8px;'
			el.appendChild(frame)
		}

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
		if (!db) {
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

	async function start() {
		if (FIREBASE_CONFIG.apiKey.startsWith('PASTE')) {
			showNotice('Chat is not set up yet: add your Firebase config at the top of js/js.js.')
			return
		}

		try {
			const [appSdk, fsSdk] = await Promise.all([
				import(SDK + 'firebase-app.js'),
				import(SDK + 'firebase-firestore.js')
			])
			fb = fsSdk

			const app = appSdk.initializeApp(FIREBASE_CONFIG)
			db = fb.getFirestore(app)

			messagesRef = fb.collection(db, 'rooms', room, 'messages')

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

	start()
}
