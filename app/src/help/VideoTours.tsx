import { useEffect, useRef, useState } from 'react';

// The raider and officer video tours (#2135), for anyone, signed in or not.
// Until someone presses play there is only a picture of our own: nothing is
// asked of YouTube. The videos are Unlisted, on Kat's channel.
const TOURS = [
  {
    id: '2vNPHj8Qs1s',
    who: 'raider',
    title: 'Raider tour',
    length: '5:31',
    text: 'Your profile, your wishlist, raid nights and where you stand for loot.'
  },
  {
    id: '9qGY6YoYH2o',
    who: 'officer',
    title: 'Officer tour',
    length: '8:27',
    text: 'Setting up a team, planning raid nights, recruiting, loot and attendance.'
  }
];

export function VideoTours() {
  return (
    <section className="help-tours" aria-labelledby="help-tours">
      <h2 id="help-tours" className="help-heading">
        Video tours
      </h2>
      <div className="help-tours-list">
        {TOURS.map((tour) => (
          <Tour key={tour.id} tour={tour} />
        ))}
      </div>
    </section>
  );
}

function Tour({ tour }: { tour: (typeof TOURS)[number] }) {
  const [playing, setPlaying] = useState(false);
  const player = useRef<HTMLIFrameElement>(null);
  // The button that had focus is gone once the player takes its place.
  useEffect(() => {
    if (playing) player.current?.focus();
  }, [playing]);
  return (
    <div>
      <div className="help-tour-frame">
        {playing ? (
          <iframe
            ref={player}
            title={`${tour.title} video`}
            src={`https://www.youtube-nocookie.com/embed/${tour.id}?autoplay=1&rel=0`}
            allow="autoplay; encrypted-media; fullscreen; picture-in-picture"
            allowFullScreen
            // YouTube refuses to play for a page it can't tell the address of.
            referrerPolicy="strict-origin-when-cross-origin"
          />
        ) : (
          <button type="button" className="help-tour-play" onClick={() => setPlaying(true)}>
            <img src={`/tour-shots/${tour.who}.webp`} alt="" width={960} height={540} loading="lazy" />
            <span className="button button-primary">
              Play the {tour.who} tour ({tour.length})
            </span>
          </button>
        )}
      </div>
      <h3>{tour.title}</h3>
      <p className="text-muted">{tour.text}</p>
    </div>
  );
}
