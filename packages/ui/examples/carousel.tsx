import { Carousel } from "@harpy/ui";

const PHOTOS = ["Harbor", "Lighthouse", "Open sea"];

export default () => (
  <Carousel.Root>
    <Carousel.ItemGroup>
      {PHOTOS.map((photo, index) => <Carousel.Item index={index}>{photo}</Carousel.Item>)}
    </Carousel.ItemGroup>
    <Carousel.Control>
      <Carousel.PrevTrigger />
      <Carousel.IndicatorGroup>
        {PHOTOS.map((_, index) => <Carousel.Indicator index={index} />)}
      </Carousel.IndicatorGroup>
      <Carousel.NextTrigger />
      <Carousel.ProgressText />
    </Carousel.Control>
  </Carousel.Root>
);
