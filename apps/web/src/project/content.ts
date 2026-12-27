import 'server-only';
import { readProject } from '@repo/shared/project';
import status from '../../../../docs/STATUS.md';
import humanTasks from '../../../../docs/HUMAN-TASKS.md';
import systemMap from '../../../../docs/SYSTEM-MAP.md';
import environments from '../../../../docs/environments.md';
import securityReview from '../../../../docs/security-review.md';
import stage01 from '../../../../docs/learn/01.md';
import stage02 from '../../../../docs/learn/02.md';
import stage03 from '../../../../docs/learn/03.md';
import stage04 from '../../../../docs/learn/04.md';
import stage05 from '../../../../docs/learn/05.md';
import stage06 from '../../../../docs/learn/06.md';
import stage07 from '../../../../docs/learn/07.md';
import stage08 from '../../../../docs/learn/08.md';
import stage09 from '../../../../docs/learn/09.md';
import stage10 from '../../../../docs/learn/10.md';
import stage11 from '../../../../docs/learn/11.md';
import stage12 from '../../../../docs/learn/12.md';
import stage13 from '../../../../docs/learn/13.md';
import stage14 from '../../../../docs/learn/14.md';
import stage15 from '../../../../docs/learn/15.md';
import stage16 from '../../../../docs/learn/16.md';
import changePath from '../../../../docs/learn/change-path.md';
import glossary from '../../../../docs/learn/glossary.md';
import practice from '../../../../docs/learn/practice.md';
import appLesson from '../../../../docs/learn/systems/app.md';
import databaseLesson from '../../../../docs/learn/systems/database.md';
import deploymentLesson from '../../../../docs/learn/systems/deployment.md';
import environmentsLesson from '../../../../docs/learn/systems/environments.md';
import githubLesson from '../../../../docs/learn/systems/github.md';
import jobsLesson from '../../../../docs/learn/systems/jobs.md';
import permissionsLesson from '../../../../docs/learn/systems/permissions.md';
import signInLesson from '../../../../docs/learn/systems/sign-in.md';
import testsLesson from '../../../../docs/learn/systems/tests.md';
import websiteLesson from '../../../../docs/learn/systems/website.md';

/**
 * The documents are part of the build, and are the only source of what the project site says.
 * test/project-documents.test.ts fails when a lesson is missing here.
 */
export const documents = {
  'STATUS.md': status,
  'HUMAN-TASKS.md': humanTasks,
  'SYSTEM-MAP.md': systemMap,
  'environments.md': environments,
  'security-review.md': securityReview,
  'learn/01.md': stage01,
  'learn/02.md': stage02,
  'learn/03.md': stage03,
  'learn/04.md': stage04,
  'learn/05.md': stage05,
  'learn/06.md': stage06,
  'learn/07.md': stage07,
  'learn/08.md': stage08,
  'learn/09.md': stage09,
  'learn/10.md': stage10,
  'learn/11.md': stage11,
  'learn/12.md': stage12,
  'learn/13.md': stage13,
  'learn/14.md': stage14,
  'learn/15.md': stage15,
  'learn/16.md': stage16,
  'learn/change-path.md': changePath,
  'learn/glossary.md': glossary,
  'learn/practice.md': practice,
  'learn/systems/app.md': appLesson,
  'learn/systems/database.md': databaseLesson,
  'learn/systems/deployment.md': deploymentLesson,
  'learn/systems/environments.md': environmentsLesson,
  'learn/systems/github.md': githubLesson,
  'learn/systems/jobs.md': jobsLesson,
  'learn/systems/permissions.md': permissionsLesson,
  'learn/systems/sign-in.md': signInLesson,
  'learn/systems/tests.md': testsLesson,
  'learn/systems/website.md': websiteLesson,
};

/** Read once, when the page is loaded. `next build` does it too, so a mistake stops the build. */
export const project = readProject(documents);
