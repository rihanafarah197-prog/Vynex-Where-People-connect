import { Router } from 'express';
import requireAuth from '../middleware/requireAuth.js';
import {
  addMeetingInvites,
  addMeetingNote,
  createMeeting,
  decideLobbyEntry,
  endMeeting,
  getMeeting,
  leaveMeeting,
  listMeetings,
  listMemberDirectory,
  removeMeetingInvite,
  requestJoinMeeting,
  sendMeetingChat,
  toggleParticipantHand,
  turnActionsIntoTasks,
  updateMyMedia,
  updateRecording
} from '../controllers/meeting.controller.js';

const router = Router();
router.use(requireAuth);

const wrap = (fn) => (req, res, next) => fn(req, res).catch(next);

router.get('/', wrap(listMeetings));
router.get('/directory', wrap(listMemberDirectory));
router.post('/', wrap(createMeeting));
router.get('/:slug', wrap(getMeeting));
router.post('/:slug/invites', wrap(addMeetingInvites));
router.delete('/:slug/invites/:userId', wrap(removeMeetingInvite));
router.post('/:slug/join-request', wrap(requestJoinMeeting));
router.post('/:slug/admit', wrap(decideLobbyEntry));
router.post('/:slug/leave', wrap(leaveMeeting));
router.post('/:slug/end', wrap(endMeeting));
router.patch('/:slug/recording', wrap(updateRecording));
router.patch('/:slug/participants/me/media', wrap(updateMyMedia));
router.patch('/:slug/participants/:participantId/hand', wrap(toggleParticipantHand));
router.post('/:slug/notes', wrap(addMeetingNote));
router.post('/:slug/actions-to-tasks', wrap(turnActionsIntoTasks));
router.post('/:slug/chat', wrap(sendMeetingChat));

export default router;
