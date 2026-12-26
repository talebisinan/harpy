import { RatingGroup } from "@harpy/ui";

export default () => (
  <RatingGroup.Root value={3} count={5}>
    <RatingGroup.Label>Rating</RatingGroup.Label>
    <RatingGroup.Control>
      {[1, 2, 3, 4, 5].map(index => <RatingGroup.Item index={index}>★</RatingGroup.Item>)}
    </RatingGroup.Control>
  </RatingGroup.Root>
);
