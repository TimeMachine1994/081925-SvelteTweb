/**
 * ADMIN ICON REGISTRY
 *
 * Maps semantic string keys to Lucide icon components, replacing the
 * emoji-as-icon pattern previously used throughout the admin UI.
 *
 * Navigation and components reference icons by key (e.g. 'memorials'),
 * and `AdminIcon` resolves the key to a component. Unknown keys fall
 * back to a neutral dot icon.
 */
import {
	LayoutDashboard,
	Home,
	HeartHandshake,
	ReceiptText,
	Video,
	Users,
	User,
	Building2,
	FileText,
	Newspaper,
	ScrollText,
	Mail,
	Database,
	BookOpen,
	Settings,
	Search,
	Bird,
	Archive,
	Calendar,
	CircleCheck,
	TriangleAlert,
	CircleDollarSign,
	Circle,
	Plus,
	Filter,
	Pencil,
	Trash2,
	Eye,
	RefreshCw,
	Globe,
	Lock,
	Copy,
	Check,
	QrCode,
	ExternalLink,
	Download,
	Share2,
	MessageSquare,
	LayoutList,
	Sliders,
	Radio,
	Upload,
	ChevronDown,
	Menu,
	ArrowLeft,
	X,
	Printer,
	Link,
	Save,
	ArrowUp,
	ArrowDown,
	GripVertical,
	Image,
	Type,
	Code,
	Mic,
	MicOff,
	VideoOff,
	Monitor,
	Smartphone,
	Power,
	PanelLeft,
	LogOut,
	Info,
	Clock,
	Tag,
	Send,
	Star,
	EyeOff,
	MapPin,
	Phone,
	ChevronRight,
	ChevronUp,
	Play,
	Music,
	HardDrive,
	AlignLeft,
	AlignCenter,
	AlignRight,
	RotateCcw,
	ArrowDownAZ,
	type IconProps
} from '@lucide/svelte';
import type { Component } from 'svelte';

export type IconComponent = Component<IconProps>;

export type IconKey =
	| 'dashboard'
	| 'sort-name'
	| 'overview'
	| 'services'
	| 'memorials'
	| 'receipts'
	| 'recordings'
	| 'streams'
	| 'users'
	| 'user'
	| 'funeral-directors'
	| 'content'
	| 'blog'
	| 'audit-logs'
	| 'email-logs'
	| 'database'
	| 'wiki'
	| 'system'
	| 'search'
	| 'logo'
	| 'archive'
	| 'calendar'
	| 'complete'
	| 'incomplete'
	| 'payment'
	| 'add'
	| 'filter'
	| 'edit'
	| 'delete'
	| 'view'
	| 'refresh'
	| 'public'
	| 'private'
	| 'copy'
	| 'check'
	| 'qr'
	| 'external'
	| 'download'
	| 'share'
	| 'chat'
	| 'content-blocks'
	| 'settings-gear'
	| 'live'
	| 'upload'
	| 'chevron-down'
	| 'menu'
	| 'back'
	| 'close'
	| 'print'
	| 'link'
	| 'save'
	| 'arrow-up'
	| 'arrow-down'
	| 'grip'
	| 'image'
	| 'text'
	| 'code'
	| 'mic'
	| 'mic-off'
	| 'video'
	| 'video-off'
	| 'monitor'
	| 'smartphone'
	| 'power'
	| 'panel-left'
	| 'log-out'
	| 'info'
	| 'clock'
	| 'tag'
	| 'send'
	| 'star'
	| 'hidden'
	| 'location'
	| 'phone'
	| 'email'
	| 'chevron-right'
	| 'chevron-up'
	| 'play'
	| 'music'
	| 'usb'
	| 'align-left'
	| 'align-center'
	| 'align-right'
	| 'reset';

export const ICONS: Record<IconKey, IconComponent> = {
	dashboard: LayoutDashboard,
	overview: Home,
	services: Bird,
	memorials: HeartHandshake,
	receipts: ReceiptText,
	recordings: Video,
	streams: Video,
	users: Users,
	user: User,
	'funeral-directors': Building2,
	content: FileText,
	blog: Newspaper,
	'audit-logs': ScrollText,
	'email-logs': Mail,
	database: Database,
	wiki: BookOpen,
	system: Settings,
	search: Search,
	logo: Bird,
	archive: Archive,
	calendar: Calendar,
	complete: CircleCheck,
	incomplete: TriangleAlert,
	payment: CircleDollarSign,
	add: Plus,
	filter: Filter,
	edit: Pencil,
	delete: Trash2,
	view: Eye,
	refresh: RefreshCw,
	public: Globe,
	private: Lock,
	copy: Copy,
	check: Check,
	qr: QrCode,
	external: ExternalLink,
	download: Download,
	share: Share2,
	chat: MessageSquare,
	'content-blocks': LayoutList,
	'settings-gear': Sliders,
	live: Radio,
	upload: Upload,
	'chevron-down': ChevronDown,
	menu: Menu,
	back: ArrowLeft,
	close: X,
	print: Printer,
	link: Link,
	save: Save,
	'arrow-up': ArrowUp,
	'arrow-down': ArrowDown,
	grip: GripVertical,
	image: Image,
	text: Type,
	code: Code,
	mic: Mic,
	'mic-off': MicOff,
	video: Video,
	'video-off': VideoOff,
	monitor: Monitor,
	smartphone: Smartphone,
	power: Power,
	'panel-left': PanelLeft,
	'log-out': LogOut,
	info: Info,
	clock: Clock,
	tag: Tag,
	send: Send,
	star: Star,
	hidden: EyeOff,
	location: MapPin,
	phone: Phone,
	email: Mail,
	'chevron-right': ChevronRight,
	'chevron-up': ChevronUp,
	play: Play,
	music: Music,
	'sort-name': ArrowDownAZ,
	usb: HardDrive,
	'align-left': AlignLeft,
	'align-center': AlignCenter,
	'align-right': AlignRight,
	reset: RotateCcw
};

export function resolveIcon(key: string | undefined): IconComponent {
	if (key && key in ICONS) {
		return ICONS[key as IconKey];
	}
	return Circle;
}
