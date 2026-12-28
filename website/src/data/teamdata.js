const mockPortrait = '/team/members/placeholder.svg';

export const teamData = [
  {
    id: 'aavahan',
    name: 'AAVAHAN',
    year: 2027,
    subtitle: 'The Cultural Chronicle',
    bookImage: '/teamassets/aavahan-book.png',
    theme: { primary: '#8B1E2D', accent: '#D4AF37' },
    groups: [
      {
        id: 'core',
        title: 'The Core Council',
        kind: 'core',
        members: [
          { id: 'aavahan-01', name: 'Member One', designation: 'President', image: mockPortrait, objectPosition: '50% 32%' },
          { id: 'aavahan-02', name: 'Member Two', designation: 'Secretary', image: mockPortrait, objectPosition: '50% 32%' },
        ],
      },
      {
        id: 'society-heads',
        title: 'Society Heads',
        kind: 'society',
        members: [
          { id: 'aavahan-03', name: 'Member Three', designation: 'Dance Society Lead', department: 'Performing Arts', image: mockPortrait },
          { id: 'aavahan-04', name: 'Member Four', designation: 'Music Society Lead', department: 'Music', image: mockPortrait },
          { id: 'aavahan-05', name: 'Member Five', designation: 'Fine Arts Society Lead', department: 'Fine Arts', image: mockPortrait },
        ],
      },
      {
        id: 'council',
        title: 'The Council Members',
        kind: 'council',
        members: [
          { id: 'aavahan-06', name: 'Member Six', designation: 'Council Member', department: 'Culture', image: mockPortrait },
          { id: 'aavahan-07', name: 'Member Seven', designation: 'Council Member', department: 'Events', image: mockPortrait },
          { id: 'aavahan-08', name: 'Member Eight', designation: 'Council Member', department: 'Creative', image: mockPortrait },
        ],
      },
      {
        id: 'guardians',
        title: 'The Guardians of the Realm',
        kind: 'guardians',
        members: [
          { id: 'aavahan-09', name: 'Member Nine', designation: 'Operations Coordinator', department: 'Operations', image: mockPortrait },
          { id: 'aavahan-10', name: 'Member Ten', designation: 'Stage Coordinator', department: 'Production', image: mockPortrait },
        ],
      },
    ],
  },
  {
    id: 'innovovate',
    name: 'INNOVOVATE',
    year: 2027,
    subtitle: 'The Technological Chronicle',
    bookImage: '/teamassets/innovovate-book.png',
    theme: { primary: '#172B4D', accent: '#C5B58A' },
    groups: [
      {
        id: 'core',
        title: 'The Core Council',
        kind: 'core',
        members: [
          { id: 'innovovate-01', name: 'Member One', designation: 'President', image: mockPortrait, objectPosition: '50% 32%' },
          { id: 'innovovate-02', name: 'Member Two', designation: 'Secretary', image: mockPortrait, objectPosition: '50% 32%' },
        ],
      },
      {
        id: 'society-heads',
        title: 'Society Heads',
        kind: 'society',
        members: [
          { id: 'innovovate-03', name: 'Member Three', designation: 'Coding Society Lead', department: 'Code & Development', image: mockPortrait },
          { id: 'innovovate-04', name: 'Member Four', designation: 'Robotics Society Lead', department: 'Robotics', image: mockPortrait },
          { id: 'innovovate-05', name: 'Member Five', designation: 'Design Society Lead', department: 'Design & Media', image: mockPortrait },
        ],
      },
      {
        id: 'council',
        title: 'The Council Members',
        kind: 'council',
        members: [
          { id: 'innovovate-06', name: 'Member Six', designation: 'Council Member', department: 'Ideas & Expo', image: mockPortrait },
          { id: 'innovovate-07', name: 'Member Seven', designation: 'Council Member', department: 'Esports', image: mockPortrait },
          { id: 'innovovate-08', name: 'Member Eight', designation: 'Council Member', department: 'Innovation', image: mockPortrait },
        ],
      },
      {
        id: 'guardians',
        title: 'The Guardians of the Realm',
        kind: 'guardians',
        members: [
          { id: 'innovovate-09', name: 'Member Nine', designation: 'Technical Coordinator', department: 'Technology', image: mockPortrait },
          { id: 'innovovate-10', name: 'Member Ten', designation: 'Operations Coordinator', department: 'Operations', image: mockPortrait },
        ],
      },
    ],
  },
];
