import React from 'react';
import PageTitle from '../layouts/PageTitle';
import MembersSelectorDemo from '../components/MembersSelector/MembersSelectorDemo';

const MembersSelectorTest = () => {
  return (
    <>
      <PageTitle 
        activeMenu="Members Selector Test" 
        motherMenu="Components" 
        pageContent="Members Selector Test" 
      />
      <MembersSelectorDemo />
    </>
  );
};

export default MembersSelectorTest; 