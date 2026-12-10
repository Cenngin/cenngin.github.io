/* Each topic links to a public project or learning direction in this exhibition. */
(() => {
  const knowledge = document.getElementById('skills');
  if (!knowledge) return;

  const topics = {
    classification: {
      description: 'How can labelled examples help assign a category to a new observation? This question runs through my machine learning studies.',
      target: 'note-data', link: 'Read the machine learning note'
    },
    evaluation: {
      description: 'An evaluation asks where a model’s decisions hold up and what kinds of errors it makes. It gives a prediction some context.',
      target: 'note-data', link: 'Read the machine learning note'
    },
    evidence: {
      description: 'An agent often has more than one source to consider. Bringing those sources together raises questions of agreement, conflict and uncertainty.',
      target: 'agents', link: 'Explore reliable LLM agents'
    },
    vision: {
      description: 'In segmentation, a model assigns a region label to each part of an image. This connects visual patterns to the boundaries of a structure.',
      target: 'segmentation', link: 'Explore medical image segmentation'
    },
    sockets: {
      description: 'A socket is the interface a program uses to exchange data with a peer. It gives me a practical entry point into networking.',
      target: 'networks', link: 'Explore network communication'
    },
    protocols: {
      description: 'TCP and UDP offer different delivery rules. Understanding those rules helps explain what an application can expect from a connection or datagram.',
      target: 'networks', link: 'Explore network communication'
    }
  };
  const buttons = [...knowledge.querySelectorAll('button[data-topic]')];
  const groups = [...knowledge.querySelectorAll('[data-domain]')];
  const link = document.getElementById('topic-link');
  for (const button of buttons) {
    button.addEventListener('click', () => {
      const group = button.closest('[data-domain]');
      const topic = topics[button.dataset.topic];
      for (const node of buttons) node.setAttribute('aria-pressed', String(node === button));
      for (const domain of groups) domain.classList.toggle('is-current', domain === group);
      document.getElementById('topic-domain').textContent = group.querySelector('h4').textContent;
      document.getElementById('topic-title').textContent = button.textContent;
      document.getElementById('topic-description').textContent = topic.description;
      link.href = '#' + topic.target;
      link.textContent = topic.link;
    });
  }
})();