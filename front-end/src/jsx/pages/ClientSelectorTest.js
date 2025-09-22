import React from 'react';
import PageTitle from '../layouts/PageTitle';
import ClientSelectorDemo from '../components/ClientSelector/ClientSelectorDemo';

const ClientSelectorTest = () => {
  return (
    <>
      <PageTitle activeMenu="Client Selector Test" motherMenu="Components" pageContent="Client Selector Test" />
      <ClientSelectorDemo />
    </>
  );
};

export default ClientSelectorTest; 