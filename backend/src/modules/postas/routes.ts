// TYPE: Functional
// ROLE: Mapa de rutas de postas: las migradas van por api/*, el resto legacy.
// RESPONSIBILITY: Montar los 21 endpoints migrados y el compartir legacy.
// MAIN OPERATION: postasRoutes monta postas/mensajes/adherir/guardar/reportes/catálogos.

import { Hono } from 'hono';
import { listPosts } from '../../api/modules/postas/list-posts.ts';
import { getPost } from '../../api/modules/postas/get-post.ts';
import { createPost } from '../../api/modules/postas/create-post.ts';
import { updatePost } from '../../api/modules/postas/update-post.ts';
import { resolvePost } from '../../api/modules/postas/resolve-post.ts';
import { deletePost } from '../../api/modules/postas/delete-post.ts';
import { listMessages } from '../../api/modules/postas/list-messages.ts';
import { createMessage } from '../../api/modules/postas/create-message.ts';
import { updateMessage } from '../../api/modules/postas/update-message.ts';
import { deleteMessage } from '../../api/modules/postas/delete-message.ts';
import { setMeetup } from '../../api/modules/postas/set-meetup.ts';
import { joinPost } from '../../api/modules/postas/join-post.ts';
import { leaveJoin } from '../../api/modules/postas/leave-join.ts';
import { savePost } from '../../api/modules/postas/save-post.ts';
import { unsavePost } from '../../api/modules/postas/unsave-post.ts';
import { listSaved } from '../../api/modules/postas/list-saved.ts';
import { reportPost } from '../../api/modules/postas/report-post.ts';
import { createReport } from '../../api/modules/postas/create-report.ts';
import { listCategories } from '../../api/modules/postas/list-categories.ts';
import { getTemplate } from '../../api/modules/postas/get-template.ts';
import { listZones } from '../../api/modules/postas/list-zones.ts';
import { verifyZone } from '../../api/modules/postas/verify-zone.ts';
import { compartirHandler } from './controllers/compartir.ts';

export function postasRoutes(): Hono {
	const app = new Hono();
	app.route('/', listPosts);
	app.route('/', getPost);
	app.route('/', createPost);
	app.route('/', updatePost);
	app.route('/', resolvePost);
	app.route('/', deletePost);
	app.route('/', listMessages);
	app.route('/', createMessage);
	app.route('/', updateMessage);
	app.route('/', deleteMessage);
	app.route('/', setMeetup);
	app.route('/', joinPost);
	app.route('/', leaveJoin);
	app.route('/', savePost);
	app.route('/', reportPost);
	app.route('/', createReport);
	app.route('/', unsavePost);
	app.route('/', listSaved);
	app.route('/', listCategories);
	app.route('/', getTemplate);
	app.route('/', listZones);
	app.route('/', verifyZone);
	// PENDIENTE: /compartir/postas/:id sirve HTML (og:* + meta refresh), no
	// entra al patrón JSON de defineEndpoint; queda legacy hasta que E. decida.
	app.get('/compartir/postas/:id', ...compartirHandler);
	return app;
}
