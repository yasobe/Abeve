import React from 'react';
import {chalk, classic, ink, neon, paper, pixel} from './looks';
import {StyledScene} from './StyledScene';

export {TEST_DURATION} from './timeline';

// The same 10-second scene in six art styles.
export const TestFilm: React.FC = () => <StyledScene look={classic} />;
export const TestPixel: React.FC = () => <StyledScene look={pixel} />;
export const TestPaper: React.FC = () => <StyledScene look={paper} />;
export const TestChalk: React.FC = () => <StyledScene look={chalk} />;
export const TestNeon: React.FC = () => <StyledScene look={neon} />;
export const TestInk: React.FC = () => <StyledScene look={ink} />;
