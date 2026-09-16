import Card from './Card.svelte';
import type { Meta, StoryObj } from '@storybook/sveltekit';

const meta: Meta<typeof Card> = {
	title: 'Componentes/Card',
	component: Card,
	tags: ['autodocs'],
	args: {
		categoria: 'Venta/Oferta',
		titulo: 'Vendo bicicleta marca Venzo',
		texto: 'Rodado 29, muy buen estado, con kit de luces. Precio a convenir.',
		autor: 'julieta_s',
		barrio: 'Barrio Centro',
		conUbicacion: true
	}
};

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};