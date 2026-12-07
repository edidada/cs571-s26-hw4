import { useEffect, useState } from "react";
import { Button, Col, Container, Form, Pagination, Row } from "react-bootstrap";
import Student from "./Student";

const Classroom = () => {
    const [students, setStudents] = useState([]);
    const [name, setName] = useState("");
    const [major, setMajor] = useState("");
    const [interest, setInterest] = useState("");
    const [page, setPage] = useState(1);
    const [error, setError] = useState(false);
    useEffect(() => {
        const controller = new AbortController();
        fetch("https://cs571api.cs.wisc.edu/rest/s26/hw4/students", {
            headers: {"X-CS571-ID": window.CS571.getBadgerId()},
            signal: controller.signal
        }).then(response => {
            if (!response.ok) throw new Error(`Student request failed: ${response.status}`);
            return response.json();
        }).then(data => {
            console.log(data);
            setStudents(data);
        }).catch(reason => {
            if (reason.name !== "AbortError") setError(true);
        });
        return () => controller.abort();
    }, []);

    const searched = students.filter(student =>
        `${student.name.first} ${student.name.last}`.toLowerCase().includes(name.trim().toLowerCase()) &&
        student.major.toLowerCase().includes(major.trim().toLowerCase()) &&
        (!interest.trim() || student.interests.some(value => value.toLowerCase().includes(interest.trim().toLowerCase())))
    );
    const pages = Math.ceil(searched.length / 24);
    const updateSearch = setter => event => {
        setter(event.target.value);
        setPage(1);
    };
    const resetSearch = () => {
        setName(""); setMajor(""); setInterest(""); setPage(1);
    };
    return <div>
        <h1>Badger Book</h1>
        <p>Search for students below!</p>
        <hr />
        <Form onSubmit={event => event.preventDefault()}>
            <Form.Label htmlFor="searchName">Name</Form.Label>
            <Form.Control id="searchName" value={name} onChange={updateSearch(setName)}/>
            <Form.Label htmlFor="searchMajor">Major</Form.Label>
            <Form.Control id="searchMajor" value={major} onChange={updateSearch(setMajor)}/>
            <Form.Label htmlFor="searchInterest">Interest</Form.Label>
            <Form.Control id="searchInterest" value={interest} onChange={updateSearch(setInterest)}/>
            <br />
            <Button type="button" variant="secondary" onClick={resetSearch}>Reset Search</Button>
        </Form>
        <p id="num-results">There are {searched.length} student(s) matching your search.</p>
        {error && <p role="alert">Unable to load students. Please try again.</p>}
        <Container fluid>
            <Row id="students">
                {searched.slice((page - 1) * 24, page * 24).map(student =>
                    <Col key={student.id} xs={12} md={6} lg={4} xl={3} className="mb-3">
                        <Student {...student}/>
                    </Col>)}
            </Row>
        </Container>
        <Pagination aria-label="Student pages">
            <Pagination.Prev disabled={page === 1 || pages === 0} onClick={() => setPage(value => value - 1)}>Previous</Pagination.Prev>
            {Array.from({length: pages}, (_, index) => index + 1).map(number =>
                <Pagination.Item key={number} active={page === number} onClick={() => setPage(number)}>{number}</Pagination.Item>)}
            <Pagination.Next disabled={page >= pages} onClick={() => setPage(value => value + 1)}>Next</Pagination.Next>
        </Pagination>
    </div>;
};

export default Classroom;
