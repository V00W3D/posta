<!--
TYPE: Functional
ROLE: Único punto de acceso a iconos Lucide de la interfaz
RESPONSIBILITY: Resolver un name de icono al SVG Lucide con trazo 1.75 y currentColor
MAIN OPERATION: Renderiza el icono pedido en 16/20/24 px con la etiqueta accesible que corresponda
-->
<script lang="ts" module>
	/**
	 * @module Icon — nombres válidos de icono (vocabulario DIS-05).
	 */
	export const NAMES_ICONO = [
		'Check', 'X', 'Ellipsis',
		'ChevronDown', 'ChevronUp', 'ChevronLeft', 'ChevronRight',
		'ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowBigUp',
		'Plus', 'Minus',
		'LocateFixed', 'Lock', 'LockKeyhole',
		'MessageCircle', 'Bookmark', 'BookmarkX',
		'ImageOff', 'Tag', 'User', 'UserPlus',
		'FileText', 'Flag', 'Scissors', 'Pencil',
		'Search', 'Bell', 'Map', 'MapPin',
		'Newspaper', 'MessagesSquare', 'ChartColumn', 'Heart', 'Rows3', 'ChartPie', 'CircleUserRound',
		'ShieldCheck', 'ShieldAlert', 'Settings', 'Send',
		'LogOut', 'LogIn', 'Info',
		'CircleCheck', 'CircleX', 'Circle', 'TriangleAlert',
		'Eye', 'EyeOff', 'KeyRound',
		'BadgeCheck', 'Users', 'HandHeart', 'Lightbulb', 'Wrench',
		'LoaderCircle', 'House', 'Dices', 'Maximize', 'Mars', 'Venus', 'VenusAndMars',
		'Share2', 'Link2', 'Trash', 'Reply', 'LayoutGrid', 'SlidersHorizontal',
		'Paperclip', 'Image',
		'Heading', 'List', 'ListOrdered', 'Quote', 'Table', 'Video', 'Music', 'AudioLines', 'CalendarDays',
		'Earth', 'UserCheck', 'UserX', 'Banknote', 'Megaphone',
		'Bold', 'Italic', 'Heading1', 'Heading2'
	] as const;

	/** Símbolo `IconName` del componente. */
	export type IconName = (typeof NAMES_ICONO)[number];
</script>
<script lang="ts">
	/**
	 * @component Icon
	 * @description Puerta única a `@lucide/svelte` (DIS-05): trazo 1.75,
	 *              color currentColor, tamaños 16/20/24. Ningún otro
	 *              componente importa Lucide directamente (salvo Shell).
	 *
	 * @prop {string} name - Nombre del icono en la tabla de equivalencias.
	 * @prop {16|20|24} tamano - Tamaño en px.
	 * @prop {string} etiqueta - Si comunica sin texto, aria-label.
	 */
	import {
		Check,
		X,
		Ellipsis,
		ChevronDown,
		ChevronUp,
		ChevronLeft,
		ChevronRight,
		ArrowLeft,
		ArrowRight,
		ArrowUp,
		Plus,
		Minus,
		LocateFixed,
		Lock,
		MessageCircle,
		Bookmark,
		BookmarkX,
		ImageOff,
		Tag,
		User,
		UserPlus,
		FileText,
		Flag,
		Scissors,
		Pencil,
		Search,
		Bell,
		Map,
		MapPin,
		Newspaper,
		MessagesSquare,
		Heart,
		Rows3,
		ChartPie,
		ChartColumn,
		CircleUserRound,
		ShieldCheck,
		ShieldAlert,
		Settings,
		Send,
		LogOut,
		LogIn,
		Info,
		CircleCheck,
		CircleX,
		Circle,
		TriangleAlert,
		Eye,
		EyeOff,
		KeyRound,
		LockKeyhole,
		BadgeCheck,
		Users,
		HandHeart,
		Lightbulb,
		Wrench,
		LoaderCircle,
		ArrowBigUp,
		House,
		Dices,
		Maximize,
		Mars,
		Venus,
		VenusAndMars,
		Share2,
		Link2,
		Trash,
		Reply,
		LayoutGrid,
		SlidersHorizontal,
		Paperclip,
		Image,
		Heading,
		List,
		Quote,
		Table,
		Video,
		Music,
		AudioLines,
		CalendarDays,
		Earth,
		UserCheck,
		UserX,
		Banknote,
		Megaphone,
		Bold,
		Italic,
		Heading1,
		Heading2,
		ListOrdered
	} from '@lucide/svelte';

	const MAPA = {
		Check,
		X,
		Ellipsis,
		ChevronDown,
		ChevronUp,
		ChevronLeft,
		ChevronRight,
		ArrowLeft,
		ArrowRight,
		ArrowUp,
		Plus,
		Minus,
		LocateFixed,
		Lock,
		MessageCircle,
		Bookmark,
		BookmarkX,
		ImageOff,
		Tag,
		User,
		UserPlus,
		FileText,
		Flag,
		Scissors,
		Pencil,
		Search,
		Bell,
		Map,
		MapPin,
		Newspaper,
		MessagesSquare,
		Heart,
		Rows3,
		ChartPie,
		ChartColumn,
		CircleUserRound,
		ShieldCheck,
		ShieldAlert,
		Settings,
		Send,
		LogOut,
		LogIn,
		Info,
		CircleCheck,
		CircleX,
		Circle,
		TriangleAlert,
		Eye,
		EyeOff,
		KeyRound,
		LockKeyhole,
		BadgeCheck,
		Users,
		HandHeart,
		Lightbulb,
		Wrench,
		LoaderCircle,
		ArrowBigUp,
		House,
		Dices,
		Maximize,
		Mars,
		Venus,
		VenusAndMars,
		Share2,
		Link2,
		Trash,
		Reply,
		LayoutGrid,
		SlidersHorizontal,
		Paperclip,
		Image,
		Heading,
		List,
		Quote,
		Table,
		Video,
		Music,
		AudioLines,
		CalendarDays,
		Earth,
		UserCheck,
		UserX,
		Banknote,
		Megaphone,
		Bold,
		Italic,
		Heading1,
		Heading2,
		ListOrdered
	} as const;

	type Props = {
		name: IconName;
		tamano?: 16 | 20 | 24;
		etiqueta?: string;
		decorativo?: boolean;
		clase?: string;
		gira?: boolean;
	};

	let { name, tamano = 16, etiqueta, decorativo, clase = '', gira = false }: Props = $props();

	// Propósito: el icono comunica solo si lleva etiqueta; sin texto visible
	// nunca queda sin nombre accesible. Si falla, no se dibuja nada.
	let Comp = $derived(MAPA[name]);
	let soloAdorno = $derived(decorativo ?? !etiqueta);
</script>

{#if Comp}
	<Comp
		size={tamano}
		strokeWidth={1.75}
		class="{gira ? 'animate-spin' : ''} {clase}"
		aria-hidden={soloAdorno ? 'true' : undefined}
		aria-label={soloAdorno ? undefined : etiqueta}
		role={soloAdorno ? undefined : 'img'}
	/>
{/if}
