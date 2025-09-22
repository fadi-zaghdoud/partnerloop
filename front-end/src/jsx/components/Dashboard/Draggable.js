import React, { useState, useEffect } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Dropdown } from 'react-bootstrap';
import KanbanBoard from './Kanban/KanbanBoard';

// Images
import back from './../../../images/back1.jpg';
import pic1 from './../../../images/profile/small/pic1.jpg';
import pic2 from './../../../images/profile/small/pic2.jpg';
import pic3 from './../../../images/profile/small/pic3.jpg';
import pic4 from './../../../images/profile/small/pic4.jpg';
import pic5 from './../../../images/profile/small/pic5.jpg';

function DropdownBox(){
	return(
		<Dropdown>
			<Dropdown.Toggle variant="" as="div" className="i-false" >	
				<Link to={"#"} data-toggle="dropdown" aria-expanded="false">
					<svg width="24" height="24" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
						<circle cx="3.5" cy="11.5" r="2.5" transform="rotate(-90 3.5 11.5)" fill="#717579"/>
						<circle cx="11.5" cy="11.5" r="2.5" transform="rotate(-90 11.5 11.5)" fill="#717579"/>
						<circle cx="19.5" cy="11.5" r="2.5" transform="rotate(-90 19.5 11.5)" fill="#717579"/>
					</svg>
				</Link>
			</Dropdown.Toggle>	
			<Dropdown.Menu  className="dropdown-menu-right"  menuAlign="right">
				<Dropdown.Item >Edit </Dropdown.Item>		
				<Dropdown.Item >Delete </Dropdown.Item>
			</Dropdown.Menu>	
		</Dropdown>
	)
}

const Kanban = () => {
	const { projectId } = useParams();
	const [projectInfo, setProjectInfo] = useState(null);

	// Mock project data - you can replace this with actual API call
	useEffect(() => {
		// In a real app, you would fetch project details here
		setProjectInfo({
			title: "Company Profile Websites Development",
			creator: "Tommy Hank",
			createdDate: "June 31, 2023",
			membersCount: 8
		});
	}, [projectId]);

	return(
		<>
			<div className="row">
				<div className="col-xl-12">
					{/* Project Header */}
					<div className="row">
						<div className="col-xl-12">
							<div className="card overflow-hidden">
								<div className="company-profile">
									<img src={back} alt="" />
								</div>
								<div className="card-body">
									<div className="row">
										<div className="col-xl-8">
											<div>
												<h4 className="fs-32 font-w700">
													{projectInfo?.title || 'Project Kanban Board'}
												</h4>
												<span className="mb-2 d-block">
													Created by {projectInfo?.creator || 'Unknown'} on {projectInfo?.createdDate || 'Unknown date'}
												</span>
												<div className="workload-button">
													<Link to={`/gantt/${projectId}`} className="btn btn-primary btn-rounded">
														<i className="fas fa-chart-gantt me-2"></i>Gantt View
													</Link>
													<Link to={"#"} className="btn btn-primary light btn-rounded">
														<i className="fas fa-user-plus me-3"></i>Invite People
													</Link>
													<Link to={"#"} className="btn btn-outline-light btn-rounded">Edit</Link>
													<Link to={"#"} className="btn btn-outline-light btn-rounded">Private</Link>
													<Link to={"#"} className="btn btn-outline-light btn-rounded">
														<i className="far fa-envelope me-3 text-primary"></i>45 Comments
													</Link>
												</div>
											</div>
										</div>
										<div className="col-xl-4 info">
											<div className="d-flex justify-content-end">
												<span><i className="fas fa-info-circle me-3"></i>Project Details</span>
												<Dropdown className="dropdown ms-3">
													<Dropdown.Toggle as="div" className="btn-link i-false" >
														<svg width="24" height="24" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
															<circle cx="12.4999" cy="3.5" r="2.5" fill="#A5A5A5"/>
															<circle cx="12.4999" cy="11.5" r="2.5" fill="#A5A5A5"/>
															<circle cx="12.4999" cy="19.5" r="2.5" fill="#A5A5A5"/>
														</svg>
													</Dropdown.Toggle>
													<Dropdown.Menu className="dropdown-menu dropdown-menu-right">
														<Dropdown.Item>Delete</Dropdown.Item>
														<Dropdown.Item>Edit</Dropdown.Item>
													</Dropdown.Menu>
												</Dropdown>
											</div>
											<div className="justify-content-end d-flex">
												<ul className="kanbanimg me-3 mb-3 mt-sm-0 mt-3">
													<li><img src={pic1} alt="" /></li>
													<li><img src={pic2} alt="" /></li>
													<li><img src={pic3} alt="" /></li>
													<li><img src={pic4} alt="" /></li>
													<li><img src={pic5} alt="" /></li>
													<li><span>{projectInfo?.membersCount || 5}+</span></li>
												</ul>
											</div>	
										</div>
									</div>
								</div>
							</div>
						</div>
					</div>

					{/* Kanban Board */}
					{projectId ? (
						<KanbanBoard />
					) : (
						<div className="alert alert-warning">
							<i className="fas fa-exclamation-triangle me-2"></i>
							Please select a project to view the Kanban board.
						</div>
					)}
				</div>
			</div>	
		</>
	)
} 
export default Kanban;