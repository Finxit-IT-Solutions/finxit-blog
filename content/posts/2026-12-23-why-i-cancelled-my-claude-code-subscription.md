---
title: Why I cancelled my Claude Code subscription
date: 2026-12-23T03:29:00+01:00
draft: false
---

For the second time this year, I did it: I cancelled my Claude Code subscription. Merry Christmas to me I guess. So much freedom to explore new things now.

## I'll Be Back

When I hit the cancel button the first time, in June this year, it was because Claude was making many stupid mistakes and I had a particularly grumpy morning. At that time I evaluated Mistral Vibe and quickly came to the realisation that it is unfortunately nowhere near - and I'm relatively humble in what I expect from LLMs. First because I tend to work with it very differently compared with a lot of others in our industry (e. g. I'm still not sold on spec-driven development) and I mostly run Sonnet anyway. So terminator style, I came back. And was we say in Austria: "[Aufgwärmt is nua a Gulasch guat](https://www.bmluk.gv.at/themen/lebensmittel/trad-lebensmittel/speisen/gulasch.html)".

## Computer Says No

[Anthropic announced that they would pull up the ladder behind them](https://www.anthropic.com/news/expanding-safeguards-ai-research), trying to lock everybody else out of their advancements. They call it security. In reality it is just capitalistic enshittification, [built on top of piracy](https://en.wikipedia.org/wiki/Project_Panama). They decide what you are allowed to do and not you.

And the reality is, I'm hitting so many blocks in two of my projects, that I simply can't use Claude for reliable work any more. It started a couple of weeks ago, mostly affecting Opus 5.5, Sonnet 5.5 was mostly okay. Now with the release of Opus and Sonnet 5.6, they are basically completely unusable:

This little red screen is more familiar to me, than I would like:

![](/assets/posts/20261223-025859.png)

_"I'm sorry, Dave. I'm afraid I can't do that."_

And this is just stupid. Attackers are still utilising open-weight models for attacks and Dario decides to take away the weapons from us to defend ourselves.

## I Have a Mic, and I Must Scream

Besides that, I'm struggling with another bug that really annoys me.

The voice mode in Claude Code does not work with my microphone. The microphone in question is a Shure MV7+, a microphone with an amazing audio quality. And yet Claude refuses to work with it:

![Couldn't start recording. Check that your microphone is accessible.](/assets/posts/20261223-023544.png)

None of the troubleshooting steps I went through could fix it.

So I far I have came to the conclusion, the problem is it is a 24-bit microphone:

![Windows sound settings: 1 channels, 24 bit, 48000 Hz](/assets/posts/20261223-023813.png)

Of course this is just an assumption, as it works with other 16-bit microphones. The Claude documentation is completely useless in this regard and has zero documentation on what is supported and what is not. The answer is probably in the bottom of a locked filing cabinet stuck in a disused lavatory with a sign on the door saying ‘Beware of the Leopard‘. And besides submitted feedback, I fear I'm so much of an edge case here, that I don't see them fixing this bug anytime soon.

## 2027: A Model Odyssey

So where do I go from here? I have no idea yet. I want to give Mistral another try, especially since they released version 4 in October. On the other hand, I would really like to explore local LLMs, but I'm definitely lacking the hardware for that at the moment.

Maybe I will have to jump the fence and give Codex or Antigravity a try, although I would like to avoid giving them money. On the other hand it looks more and more like Anthropic's "We are the good guys!" was just marketing after all. Maybe they should ask themselves: "[Are we the baddies?](https://youtu.be/ToKcmnrE5oY?si=Ju3ZUrvbm5SDkwpW&t=47)".

Maybe this time I will actually hear Claude sing [Daisy Bell](https://youtu.be/E7WQ1tdxSqI?t=27).

> Daisy, Daisy,
> Give me your answer, do!
> I'm half crazy,
> All for the love of you!
> It won't be a stylish marriage,
> I can't afford a carriage,
> But you'll look sweet upon the seat
> Of a bicycle built for two!
